import { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import type { CharacterChangeHandler, CharacterData, Feature } from '~/types/character';
import {
  calculateModifier,
  calculateSpellSlots,
  calculateTotalLevel,
  normalizeCharacterData,
  getHitDiceGroups,
  abilityToSkills,
  skillToAbility,
  slotsLeft,
  SPELL_LEVEL_LABELS,
} from '~/utils/characterUtils';
import {
  rollAbilityCheck,
  rollSavingThrow,
  rollSkillCheck,
  rollAttack,
  rollDamage,
  rollDeathSave,
  rollHealing,
  calculateProficiencyBonus,
} from '~/utils/diceRoller';
import type { RollMode, RollResult } from '~/utils/diceRoller';
import { readAttackBonus } from '~/utils/attacks';
import type { BonusDamageFeature, SmiteOption } from '~/utils/bonusDamageFeatures';
import {
  formatSigned,
  initiativeOf,
  setDexterity,
  setInitiative,
  syncInitiative,
} from '~/utils/characterDerive';
import { afterToHit, NO_CRITS, spellKey, toggleCrit } from '~/utils/critSwitches';
import { useSharedRolls } from '~/hooks/useSharedRolls';
import type { RollProblemDetails } from '~/components/character-sheet/RollProblem';
import { parseCharacter } from '~/utils/characterStore';
import {
  concentrationBonus,
  concentrationDC,
  concentrationNotice,
  endConcentration,
  resolveSave,
} from '~/utils/concentration';
import { CONDITIONS } from '~/utils/conditions';
import {
  applyDeathSave,
  deathSaveOutcome,
  lifeNotice,
  lifeState,
  reviveToDying,
  setDeathSaves,
  setStable,
  settleLifeState,
} from '~/utils/lifeState';
import { editsBreakUndo, recordChange, sealNewest, undoChange, type UndoEntry } from '~/utils/undo';
import {
  applyDamage,
  applyHealing,
  castSpell,
  changeSorceryPoints,
  changeSpellSlot,
  longRest,
  setExhaustion,
  setTempHp,
  spendHitDie,
  toggleCondition,
  toggleInspiration,
} from '~/utils/playChanges';
import { spellLevel, type CastHow } from '~/utils/spellRolls';
import { buildSheetLink } from '~/utils/pdfLink';
import { INITIAL_SECTION, selectSection, type Section } from '~/utils/sheetSections';

/** Starts a download. An empty filename leaves the name to the server. */
function startDownload(url: string, filename = '') {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/** The spell cast last, by its place on the sheet, because two can have the same name. */
export interface LastCast {
  list: 'cantrips' | 'spells';
  index: number;
  /** The level its rolls are for, or null when it isn't known. */
  level: number | null;
  /** Such as "Cast with a 2nd-level slot" */
  text: string;
}

/** What a change did to the character's state and concentration, in words. */
const changeNotice = (before: CharacterData, after: CharacterData) =>
  [lifeNotice(before, after), concentrationNotice(before, after)].filter(Boolean).join('. ');

/** Downloads a file made here. It is released later, because iPhones read it after the click. */
function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  startDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * @param onCommit called whenever the character to keep changes: after each change made in play,
 *   on Save and on import, but not for edits still being made.
 */
export function useCharacterSheet(
  initialCharacter: CharacterData,
  onCommit?: (character: CharacterData) => void,
) {
  const [character, setCharacter] = useState<CharacterData>(
    normalizeCharacterData(initialCharacter),
  );
  // Set only while editing: the character without the edits, for Cancel to go back to.
  const [beforeEdit, setBeforeEdit] = useState<CharacterData | null>(null);
  const isEditing = beforeEdit !== null;
  const [hpAdjustAmount, setHpAdjustAmount] = useState<string>('');
  const [editingTempHp, setEditingTempHp] = useState(false);
  const [sectionState, setSectionState] = useState(INITIAL_SECTION);
  const [expandedFeatures, setExpandedFeatures] = useState<{ [key: string | number]: boolean }>({});
  const [pdfVersion, setPdfVersion] = useState<'2024' | 'original'>('2024');
  const [rollHistory, setRollHistory] = useState<RollResult[]>([]);
  const [latestRoll, setLatestRoll] = useState<RollResult | null>(null);
  const [rollProblem, setRollProblem] = useState<RollProblemDetails | null>(null);
  const [rollMode, setRollMode] = useState<RollMode>('normal');
  const [critSwitches, setCritSwitches] = useState(NO_CRITS);
  /** What the latest roll did to the Crit switches or the death saves, if anything. */
  const [rollNotice, setRollNotice] = useState('');
  const [undoList, setUndoList] = useState<UndoEntry[]>([]);
  /** The latest change that isn't a roll, for screen readers. The id makes a repeat count. */
  const [statusNotice, setStatusNotice] = useState({ id: 0, text: '' });
  const [damageIsCrit, setDamageIsCrit] = useState(false);
  const [lastCast, setLastCast] = useState<LastCast | null>(null);
  const [openSmitePicker, setOpenSmitePicker] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const { sharedRolls, submitRoll } = useSharedRolls();

  const committed = beforeEdit ?? character;
  const lastCommitted = useRef(committed);
  useEffect(() => {
    if (lastCommitted.current === committed) return;
    lastCommitted.current = committed;
    onCommit?.(committed);
  }, [committed, onCommit]);

  /**
   * Makes a change that belongs to play rather than to editing. While editing it also goes into
   * the copy without the edits, so neither Cancel nor a reload undoes it.
   * @param undoLabel what undo calls it, or null for a change that undo doesn't cover
   */
  const applyPlayChange = (
    change: (c: CharacterData) => CharacterData,
    undoLabel: string | null,
    { joinKey, notice }: { joinKey?: string; notice?: string } = {},
  ) => {
    const after = change(committed);
    setCharacter(change);
    setBeforeEdit((prev) => prev && change(prev));
    if (undoLabel) setUndoList((prev) => recordChange(prev, undoLabel, committed, after, joinKey));
    announce(notice ?? changeNotice(committed, after));
  };

  const announce = (text: string) => {
    if (text) setStatusNotice((prev) => ({ id: prev.id + 1, text }));
  };

  const handleUndo = () => {
    const [newest, ...rest] = undoList;
    if (!newest || isEditing) return;
    setCharacter((prev) => undoChange(prev, newest));
    setUndoList(rest);
    setLastCast(null);
    announce(`Undone: ${newest.label}`);
  };

  // Derived values
  const combinedRolls = useMemo(() => {
    const localIds = new Set(rollHistory.map((r) => r.id));
    const remoteRolls = sharedRolls
      .filter((r) => !localIds.has(r.id))
      .map((r) => ({
        ...r,
        timestamp: new Date(r.timestamp),
        isRemote: true as const,
      }));
    const localRolls = rollHistory.map((r) => ({
      ...r,
      characterName: character.characterName || 'Unknown',
      isRemote: false as const,
    }));
    return [...localRolls, ...remoteRolls]
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 100);
  }, [rollHistory, sharedRolls, character.characterName]);

  const proficiencyBonus = useMemo(() => {
    const totalLevel = calculateTotalLevel(character);
    return calculateProficiencyBonus(totalLevel);
  }, [character.classes, character.level]);

  const abilityModifiers = useMemo(
    () => ({
      strength: calculateModifier(parseInt(character.strength) || 0),
      dexterity: calculateModifier(parseInt(character.dexterity) || 0),
      constitution: calculateModifier(parseInt(character.constitution) || 0),
      intelligence: calculateModifier(parseInt(character.intelligence) || 0),
      wisdom: calculateModifier(parseInt(character.wisdom) || 0),
      charisma: calculateModifier(parseInt(character.charisma) || 0),
    }),
    [
      character.strength,
      character.dexterity,
      character.constitution,
      character.intelligence,
      character.wisdom,
      character.charisma,
    ],
  );

  const calculatedInitiative = formatSigned(initiativeOf(character));

  const sortedSkills = useMemo(() => {
    return Object.entries(character.skills).sort(([a], [b]) => a.localeCompare(b));
  }, [character.skills]);

  // Lookup tables for ability score recalculation
  const abilityKeyToName: Record<string, string> = {
    strength: 'Strength',
    dexterity: 'Dexterity',
    constitution: 'Constitution',
    intelligence: 'Intelligence',
    wisdom: 'Wisdom',
    charisma: 'Charisma',
  };
  const abilityAbbrevToKey: Record<string, string> = {
    STR: 'strength',
    DEX: 'dexterity',
    CON: 'constitution',
    INT: 'intelligence',
    WIS: 'wisdom',
    CHA: 'charisma',
  };
  const formatMod = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

  // Character change handlers
  const handleCharacterChange: CharacterChangeHandler = (key, value) => {
    const abilityName = abilityKeyToName[key as string];
    if (abilityName) {
      setCharacter((prev) => {
        const pb = calculateProficiencyBonus(calculateTotalLevel(prev));
        const newMod = calculateModifier(parseInt(String(value)) || 0);

        const newSkills = { ...prev.skills };
        for (const skillName of abilityToSkills[abilityName] ?? []) {
          if (newSkills[skillName]) {
            const sk = newSkills[skillName];
            const total = newMod + (sk.proficient ? pb : 0) + (sk.bonus || 0);
            newSkills[skillName] = { ...sk, value: formatMod(total) };
          }
        }

        // savingThrowKey uses lowercase (e.g. 'dexterity'), not the capitalized abilityName
        const newSavingThrows = { ...prev.savingThrows };
        const stKey = abilityName.toLowerCase();
        if (newSavingThrows[stKey]) {
          const st = newSavingThrows[stKey];
          const total = newMod + (st.proficient ? pb : 0) + (st.bonus || 0);
          newSavingThrows[stKey] = { ...st, value: formatMod(total) };
        }

        const next = { ...prev, skills: newSkills, savingThrows: newSavingThrows };
        return key === 'dexterity' ? setDexterity(next, String(value)) : { ...next, [key]: value };
      });
    } else if (key === 'initiative') {
      setCharacter((prev) => setInitiative(prev, String(value)));
    } else {
      setCharacter((prev) => ({ ...prev, [key]: value }));
    }
  };

  const handleSkillChange = (skillName: string, proficient: boolean) => {
    setCharacter((prev) => {
      const abilityKey = abilityAbbrevToKey[skillToAbility[skillName]] as keyof CharacterData;
      const mod = abilityKey ? calculateModifier(parseInt(prev[abilityKey] as string) || 0) : 0;
      const pb = calculateProficiencyBonus(calculateTotalLevel(prev));
      const bonus = prev.skills[skillName]?.bonus || 0;
      const total = mod + (proficient ? pb : 0) + bonus;
      return {
        ...prev,
        skills: {
          ...prev.skills,
          [skillName]: { ...prev.skills[skillName], proficient, value: formatMod(total) },
        },
      };
    });
  };

  const handleSkillValueChange = (skillName: string, value: string) => {
    setCharacter((prev) => ({
      ...prev,
      skills: { ...prev.skills, [skillName]: { ...prev.skills[skillName], value } },
    }));
  };

  const handleSavingThrowChange = (name: string, proficient: boolean) => {
    setCharacter((prev) => {
      const abilityKey = name.toLowerCase() as keyof CharacterData;
      const mod = calculateModifier(parseInt(prev[abilityKey] as string) || 0);
      const pb = calculateProficiencyBonus(calculateTotalLevel(prev));
      const bonus = prev.savingThrows[name]?.bonus || 0;
      const total = mod + (proficient ? pb : 0) + bonus;
      return {
        ...prev,
        savingThrows: {
          ...prev.savingThrows,
          [name]: { ...prev.savingThrows[name], proficient, value: formatMod(total) },
        },
      };
    });
  };

  const handleSavingThrowValueChange = (name: string, value: string) => {
    setCharacter((prev) => ({
      ...prev,
      savingThrows: { ...prev.savingThrows, [name]: { ...prev.savingThrows[name], value } },
    }));
  };

  const handleSkillBonusChange = (skillName: string, bonus: number) => {
    setCharacter((prev) => {
      const sk = prev.skills[skillName];
      if (!sk) return prev;
      const abilityKey = abilityAbbrevToKey[skillToAbility[skillName]] as keyof CharacterData;
      const mod = abilityKey ? calculateModifier(parseInt(prev[abilityKey] as string) || 0) : 0;
      const pb = calculateProficiencyBonus(calculateTotalLevel(prev));
      const total = mod + (sk.proficient ? pb : 0) + bonus;
      return {
        ...prev,
        skills: { ...prev.skills, [skillName]: { ...sk, bonus, value: formatMod(total) } },
      };
    });
  };

  const handleSavingThrowBonusChange = (name: string, bonus: number) => {
    setCharacter((prev) => {
      const st = prev.savingThrows[name];
      if (!st) return prev;
      const abilityKey = name.toLowerCase() as keyof CharacterData;
      const mod = calculateModifier(parseInt(prev[abilityKey] as string) || 0);
      const pb = calculateProficiencyBonus(calculateTotalLevel(prev));
      const total = mod + (st.proficient ? pb : 0) + bonus;
      return {
        ...prev,
        savingThrows: { ...prev.savingThrows, [name]: { ...st, bonus, value: formatMod(total) } },
      };
    });
  };

  const handleAttackChange = (
    index: number,
    key: 'name' | 'atkBonus' | 'damage',
    value: string,
  ) => {
    const newAttacks = [...character.attacks];
    newAttacks[index] = { ...newAttacks[index], [key]: value };
    handleCharacterChange('attacks', newAttacks);
  };

  const handleAddSpell = () => {
    handleCharacterChange('spells', [
      ...character.spells,
      {
        name: 'New Spell',
        level: '0',
        school: '',
        castingTime: '1 action',
        range: 'Self',
        duration: 'Instantaneous',
        description: '',
        concentration: false,
        ritual: false,
        components: '',
      },
    ]);
  };

  const handleDeleteSpell = (index: number) => {
    handleCharacterChange(
      'spells',
      character.spells.filter((_, i) => i !== index),
    );
  };

  const handleFeatureChange = (
    index: number,
    key: 'name' | 'description' | 'category',
    value: string,
  ) => {
    const newFeatures = [...character.features];
    newFeatures[index] = { ...newFeatures[index], [key]: value };
    handleCharacterChange('features', newFeatures);
  };

  const handleAddFeature = () => {
    const newFeature: Feature = { name: 'New Feature', description: '', category: 'custom' };
    handleCharacterChange('features', [...character.features, newFeature]);
  };

  const handleDeleteFeature = (index: number) => {
    handleCharacterChange(
      'features',
      character.features.filter((_, i) => i !== index),
    );
  };

  const toggleFeatureExpanded = (index: number | string) => {
    setExpandedFeatures((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const handleAddCantrip = () => {
    handleCharacterChange('cantrips', [
      ...character.cantrips,
      {
        name: 'New Cantrip',
        level: '0',
        school: '',
        castingTime: '1 action',
        range: 'Self',
        duration: 'Instantaneous',
        description: '',
        concentration: false,
        ritual: false,
        components: '',
      },
    ]);
  };

  const handleDeleteCantrip = (index: number) => {
    handleCharacterChange(
      'cantrips',
      character.cantrips.filter((_, i) => i !== index),
    );
  };

  const handleAddAttack = () => {
    handleCharacterChange('attacks', [
      ...character.attacks,
      { name: 'New Weapon', atkBonus: '+0', damage: '1d4' },
    ]);
  };

  const handleDeleteAttack = (index: number) => {
    // The switches go by position, which this changes.
    setCritSwitches(NO_CRITS);
    handleCharacterChange(
      'attacks',
      character.attacks.filter((_, i) => i !== index),
    );
  };

  // Roll helpers
  const parseModifier = (modString: string): number => {
    const match = modString.match(/([+-]?\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  };

  const addRoll = (roll: RollResult, notice = '') => {
    setRollHistory((prev) => [roll, ...prev].slice(0, 50));
    setLatestRoll(roll);
    setRollNotice(notice);
    setRollProblem(null);
    submitRoll({
      ...roll,
      characterName: character.characterName || 'Unknown',
      timestamp: roll.timestamp.toISOString(),
    });
  };

  /** Adds a damage or healing roll, or says why there is none. */
  const addRollOrExplain = (roll: RollResult | null, problem: RollProblemDetails) => {
    if (roll) addRoll(roll);
    else setRollProblem(problem);
  };

  /** Makes a d20 roll with the chosen advantage setting, which is used up. */
  const addD20Roll = (roll: (mode: RollMode) => RollResult) => {
    const result = roll(rollMode);
    addRoll(result);
    setRollMode('normal');
    return result;
  };

  const handleRollAbilityCheck = (abilityName: string, modifier: string) => {
    addD20Roll((mode) => rollAbilityCheck(abilityName, parseModifier(modifier), mode));
  };

  const handleRollInitiative = () => {
    addD20Roll((mode) => rollAbilityCheck('Initiative', initiativeOf(character), mode));
  };

  const handleRollSavingThrow = (throwName: string, modifier: string) => {
    addD20Roll((mode) => rollSavingThrow(throwName, parseModifier(modifier), mode));
  };

  const handleRollDeathSave = () => {
    if (lifeState(character) !== 'dying') return;
    // Nothing is added to the die, so the total is the die that counted.
    const { total } = addD20Roll(rollDeathSave);
    setRollNotice(deathSaveOutcome(character, total));
    applyPlayChange((c) => applyDeathSave(c, total), 'death save', { notice: '' });
  };

  const handleRollSkillCheck = (skillName: string, modifier: string) => {
    addD20Roll((mode) => rollSkillCheck(skillName, parseModifier(modifier), mode));
  };

  /** @param key the attack's Crit switch: a spell's, unless an attack in the list gives its own */
  const handleRollAttack = (weaponName: string, bonus: string, key = spellKey(weaponName)) => {
    const reading = readAttackBonus(bonus);
    if (reading.kind !== 'hit') return;
    const { natural } = addD20Roll((mode) => rollAttack(weaponName, reading.bonus, mode));
    const crit = afterToHit(critSwitches, key, weaponName, natural);
    setCritSwitches(crit.switches);
    setRollNotice(crit.notice);
  };

  const handleRollDamage = (
    weaponName: string,
    damageFormula: string,
    diceSides?: number,
    key = spellKey(weaponName),
  ) => {
    addRollOrExplain(rollDamage(weaponName, damageFormula, diceSides, critSwitches.has(key)), {
      name: weaponName,
      text: damageFormula,
    });
  };

  const handleRollHealing = (spellName: string, healingFormula: string) => {
    addRollOrExplain(rollHealing(spellName, healingFormula), {
      name: spellName,
      text: healingFormula,
    });
  };

  /** @param weaponDamage the attack's damage, for features that roll the weapon's die again */
  const handleRollBonusDamage = (
    feature: BonusDamageFeature,
    weaponDamage: string,
    key: string,
  ) => {
    const crit = critSwitches.has(key) && !feature.critOnly;
    addRollOrExplain(
      feature.dice ? rollDamage(feature.name, feature.dice, undefined, crit) : null,
      {
        name: feature.name,
        text: weaponDamage,
        missingDie: true,
      },
    );
  };

  /** Rolls a smite and spends its slot in one step. */
  const handleRollSmite = (featureName: string, option: SmiteOption, key: string) => {
    setOpenSmitePicker(null);
    if (slotsLeft(character, option.slotKey) <= 0) return;
    const roll = rollDamage(featureName, option.dice, undefined, critSwitches.has(key));
    if (!roll) return;
    addRoll(roll);
    applyPlayChange((c) => changeSpellSlot(c, option.slotKey, 1), `${featureName} slot`);
  };

  /** Casts a spell outside editing: its slot and its concentration are one change, and one undo. */
  const handleCast = (list: LastCast['list'], index: number, how: CastHow) => {
    const spell = character[list][index];
    if (!spell) return;
    // A second tap can come after the last slot is gone.
    if (how.kind === 'slot' && slotsLeft(character, how.key) <= 0) return;
    const change = (c: CharacterData) => castSpell(c, spell, how);
    let level = spellLevel(spell, list === 'cantrips');
    let way = '';
    if (how.kind === 'slot') {
      const pact = how.key === 'warlock';
      level = pact ? (calculateSpellSlots(character).warlockSlots?.level ?? null) : Number(how.key);
      const label = SPELL_LEVEL_LABELS[(level ?? 1) - 1];
      way = pact ? ` with a pact slot, ${label} level` : ` with a ${label}-level slot`;
    } else if (how.kind === 'ritual') way = ' as a ritual';
    else if (how.kind === 'free') way = ' without a slot';

    const now = spell.concentration && change(character).concentratingOn;
    const started = now ? `. Concentrating on ${now.spell}` : '';
    applyPlayChange(change, `casting ${spell.name}`, {
      notice: `Cast ${spell.name}${way}${started}`,
    });
    setLastCast({ list, index, level, text: `Cast${way}` });
  };

  const handleRollConcentrationSave = () => {
    const on = character.concentratingOn;
    const bonus = concentrationBonus(character);
    if (!on?.saves?.length || bonus === null) return;
    const dc = concentrationDC(on.saves[0]);
    const { total } = addD20Roll((mode) => rollSavingThrow('Concentration', bonus, mode));
    const passed = total >= dc;
    setRollNotice(`${passed ? 'Kept' : 'Lost'} ${on.spell}`);
    applyPlayChange((c) => resolveSave(c, passed), 'concentration save', { notice: '' });
  };
  /** For dice rolled at the table, and for a DM's ruling. */
  const handleResolveSave = (passed: boolean) =>
    applyPlayChange((c) => resolveSave(c, passed), 'concentration save', {
      ...(passed && { notice: `Kept ${character.concentratingOn?.spell}` }),
    });
  const handleEndConcentration = () =>
    applyPlayChange(endConcentration, `ending ${character.concentratingOn?.spell}`);

  const handleToggleCrit = (key: string) => setCritSwitches((prev) => toggleCrit(prev, key));

  const dismissLatestRoll = useCallback(() => setLatestRoll(null), []);
  const dismissRollProblem = useCallback(() => setRollProblem(null), []);

  const handleClearHistory = () => {
    if (window.confirm('Clear your rolls from this list?')) setRollHistory([]);
  };

  // HP handlers
  const applyHpAmount = (change: typeof applyDamage, label: string, crit = false) => {
    const amount = parseInt(hpAdjustAmount) || 0;
    if (amount <= 0) return;
    applyPlayChange((c) => change(c, amount, crit), `${amount} ${label}`);
    setHpAdjustAmount('');
    setDamageIsCrit(false);
  };
  const handleApplyHealing = () => applyHpAmount(applyHealing, 'healing');
  const handleApplyDamage = () => {
    const crit = damageIsCrit && lifeState(character) !== 'up';
    applyHpAmount(applyDamage, crit ? 'crit damage' : 'damage', crit);
  };
  const damageCrit =
    lifeState(character) === 'up'
      ? undefined
      : { on: damageIsCrit, toggle: () => setDamageIsCrit((prev) => !prev) };

  const handleSetTempHp = (value: string) =>
    applyPlayChange((c) => setTempHp(c, parseInt(value)), 'temporary HP', { joinKey: 'temp' });
  const handleStartTempHp = () => setUndoList(sealNewest);

  // Status handlers
  const handleSetDeathSaves = (successes: number, failures: number) =>
    applyPlayChange((c) => setDeathSaves(c, successes, failures), 'death save');
  const handleSetStable = (stable: boolean) =>
    applyPlayChange((c) => setStable(c, stable), stable ? 'stable' : 'not stable');
  const handleNotDead = () => applyPlayChange(reviveToDying, 'not dead');

  const handleToggleCondition = (key: string) => {
    const name = CONDITIONS.find((condition) => condition.key === key)?.name ?? key;
    const notice = `${name} ${character.conditions?.includes(key) ? 'off' : 'on'}`;
    applyPlayChange((c) => toggleCondition(c, key), null, { notice });
  };
  const handleSetExhaustion = (level: number) =>
    applyPlayChange((c) => setExhaustion(c, level), null, { notice: `Exhaustion ${level}` });
  const handleToggleInspiration = () =>
    applyPlayChange(toggleInspiration, null, {
      notice: `Inspiration ${character.inspiration ? 'off' : 'on'}`,
    });

  const handleLongRest = () => {
    const question = [
      'Take a long rest? This restores hit points, hit dice, spell slots and sorcery points, and removes temporary HP.',
      ...(character.exhaustion ? ['It also lowers exhaustion by one level.'] : []),
      ...(lifeState(character) === 'up'
        ? []
        : [`It ends the ${lifeState(character)} state and clears death saves.`]),
      ...(character.concentratingOn
        ? [`It also ends concentration on ${character.concentratingOn.spell}.`]
        : []),
    ];
    if (!window.confirm(question.join(' '))) return;
    applyPlayChange(longRest, 'long rest');
    setLastCast(null);
  };

  const handleSpellSlotChange = (key: string, delta: number) =>
    applyPlayChange(
      (c) => changeSpellSlot(c, key, delta),
      key === 'warlock' ? 'pact slot' : `${SPELL_LEVEL_LABELS[Number(key) - 1]}-level slot`,
    );

  const handleSorceryPointChange = (delta: number) =>
    applyPlayChange((c) => changeSorceryPoints(c, delta), 'sorcery point');

  const handleSpendHitDie = (dieSides: number) => {
    const group = getHitDiceGroups(character).find((g) => g.dieSides === dieSides);
    if (!group || group.remaining <= 0) return;
    const result = rollHealing('Hit Die', `1d${dieSides}`, abilityModifiers.constitution);
    if (!result) return;
    addRoll(result);
    applyPlayChange((c) => spendHitDie(c, dieSides, result.total), `hit die (d${dieSides})`);
  };

  // Export / import
  const exportToPDF = async () => {
    try {
      const { mapCharacterToPDF, mapCharacterToPDF2024 } = await import('~/utils/pdfFieldMapping');
      const mapFields = pdfVersion === '2024' ? mapCharacterToPDF2024 : mapCharacterToPDF;
      const fields = mapFields({ ...character, class: character.class || '' });
      // The server fills in the PDF: Opera on Android can't be relied on to save a file made here.
      const { link, playStyleLeftOut } = await buildSheetLink(
        pdfVersion,
        character.characterName,
        fields,
      );
      startDownload(link);
      if (playStyleLeftOut) {
        alert(
          "The play style was left out of this PDF because this browser can't send that much text. A newer browser can include it.",
        );
      }
    } catch (error) {
      console.error('Error exporting PDF:', error);
      alert(`Failed to export PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const startEditing = () => {
    setBeforeEdit(character);
    setLastCast(null);
    setCharacter(syncInitiative);
  };

  const saveEditing = () => {
    const edited = settleLifeState(syncInitiative(character));
    setCharacter(edited);
    if (beforeEdit) {
      if (editsBreakUndo(beforeEdit, edited)) setUndoList([]);
      announce(changeNotice(beforeEdit, edited));
    }
    setBeforeEdit(null);
  };

  /** Undoes the edits made since Edit was pressed, and nothing else. */
  const cancelEditing = () => {
    if (beforeEdit) setCharacter(beforeEdit);
    setCritSwitches(NO_CRITS);
    setBeforeEdit(null);
  };

  const exportToJSON = () => {
    try {
      const blob = new Blob([JSON.stringify(character, null, 2)], { type: 'application/json' });
      downloadFile(blob, `${character.characterName}_character_data.json`);
    } catch (error) {
      console.error('Error exporting JSON:', error);
      alert(
        `Failed to export character data: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  };

  const importFromJSON = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = parseCharacter(JSON.parse(e.target?.result as string));
        if (!parsed.ok) throw new Error(parsed.reason);
        setCharacter(normalizeCharacterData(parsed.character));
        setUndoList([]);
        setLastCast(null);
        setDamageIsCrit(false);
        setRollProblem(null);
        setRollMode('normal');
        setCritSwitches(NO_CRITS);
        alert(`Successfully imported character: ${parsed.character.characterName}`);
      } catch (error) {
        console.error('Error importing JSON:', error);
        alert(
          `Failed to import character data: ${error instanceof Error ? error.message : 'Invalid JSON file'}`,
        );
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return {
    // State
    character,
    setCharacter,
    isEditing,
    startEditing,
    saveEditing,
    cancelEditing,
    hpAdjustAmount,
    setHpAdjustAmount,
    editingTempHp,
    setEditingTempHp,
    section: sectionState.section,
    activeTab: sectionState.activeTab,
    selectSection: (section: Section) => setSectionState((prev) => selectSection(prev, section)),
    expandedFeatures,
    pdfVersion,
    setPdfVersion,
    rollMode,
    setRollMode,
    critSwitches,
    rollNotice,
    statusNotice,
    undoLabel: undoList[0]?.label,
    damageCrit,
    handleToggleCrit,
    latestRoll,
    dismissLatestRoll,
    rollProblem,
    dismissRollProblem,
    lastCast,
    openSmitePicker,
    setOpenSmitePicker,
    fileInputRef,
    // Derived
    combinedRolls,
    proficiencyBonus,
    abilityModifiers,
    calculatedInitiative,
    sortedSkills,
    // Handlers
    handleCharacterChange,
    handleSkillChange,
    handleSkillValueChange,
    handleSkillBonusChange,
    handleSavingThrowChange,
    handleSavingThrowValueChange,
    handleSavingThrowBonusChange,
    handleAttackChange,
    handleAddSpell,
    handleDeleteSpell,
    handleFeatureChange,
    handleAddFeature,
    handleDeleteFeature,
    toggleFeatureExpanded,
    handleAddCantrip,
    handleDeleteCantrip,
    handleAddAttack,
    handleDeleteAttack,
    parseModifier,
    addRoll,
    handleRollAbilityCheck,
    handleRollInitiative,
    handleRollSavingThrow,
    handleRollSkillCheck,
    handleRollAttack,
    handleRollDamage,
    handleRollHealing,
    handleRollBonusDamage,
    handleRollSmite,
    handleCast,
    handleRollConcentrationSave,
    handleResolveSave,
    handleEndConcentration,
    handleClearHistory,
    handleApplyHealing,
    handleApplyDamage,
    handleSetTempHp,
    handleStartTempHp,
    handleUndo,
    handleRollDeathSave,
    handleSetDeathSaves,
    handleSetStable,
    handleNotDead,
    handleToggleCondition,
    handleSetExhaustion,
    handleToggleInspiration,
    handleLongRest,
    handleSpendHitDie,
    handleSpellSlotChange,
    handleSorceryPointChange,
    exportToPDF,
    exportToJSON,
    importFromJSON,
  };
}
