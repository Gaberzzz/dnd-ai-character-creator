import { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import type { CharacterChangeHandler, CharacterData, Feature } from '~/types/character';
import {
  calculateModifier,
  calculateTotalLevel,
  normalizeCharacterData,
  getSpellcastingAbilityScore,
  getHitDiceGroups,
  abilityToSkills,
  skillToAbility,
} from '~/utils/characterUtils';
import {
  rollAbilityCheck,
  rollSavingThrow,
  rollSkillCheck,
  rollAttack,
  rollDamage,
  rollHealing,
  calculateProficiencyBonus,
} from '~/utils/diceRoller';
import type { RollResult } from '~/utils/diceRoller';
import { getBonusDamageFeatures } from '~/utils/bonusDamageFeatures';
import { useSharedRolls } from '~/hooks/useSharedRolls';
import { parseCharacter } from '~/utils/characterStore';
import {
  applyDamage,
  applyHealing,
  changeSorceryPoints,
  changeSpellSlot,
  longRest,
  setTempHp,
  spendHitDie,
} from '~/utils/playChanges';
import { INITIAL_SECTION, selectSection, type Section } from '~/utils/sheetSections';

/** Starts a download. The file is released later, because iPhones read it after the click. */
function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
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
   */
  const applyPlayChange = (change: (c: CharacterData) => CharacterData) => {
    setCharacter(change);
    setBeforeEdit((prev) => prev && change(prev));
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

  const bonusDamageFeatures = useMemo(() => {
    const primaryClassName =
      character.classes && character.classes.length > 0
        ? character.classes[0].name
        : character.class || '';
    const totalLevel = calculateTotalLevel(character);
    return getBonusDamageFeatures(
      primaryClassName,
      totalLevel.toString(),
      character.features,
      character.race,
    );
  }, [character.classes, character.class, character.features, character.race]);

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

  const calculatedInitiative = useMemo(() => {
    const dexMod = abilityModifiers.dexterity;
    return dexMod >= 0 ? `+${dexMod}` : `${dexMod}`;
  }, [abilityModifiers.dexterity]);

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

        return { ...prev, [key]: value, skills: newSkills, savingThrows: newSavingThrows };
      });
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

  const addRoll = (roll: RollResult) => {
    setRollHistory((prev) => [roll, ...prev].slice(0, 50));
    setLatestRoll(roll);
    submitRoll({
      ...roll,
      characterName: character.characterName || 'Unknown',
      timestamp: roll.timestamp.toISOString(),
    });
  };

  const handleRollAbilityCheck = (abilityName: string, modifier: string) => {
    addRoll(rollAbilityCheck(abilityName, parseModifier(modifier)));
  };

  const handleRollSavingThrow = (throwName: string, modifier: string) => {
    addRoll(rollSavingThrow(throwName, parseModifier(modifier)));
  };

  const handleRollSkillCheck = (skillName: string, modifier: string) => {
    addRoll(rollSkillCheck(skillName, parseModifier(modifier)));
  };

  const handleRollAttack = (weaponName: string, bonus: string) => {
    addRoll(rollAttack(weaponName, parseModifier(bonus)));
  };

  const handleRollDamage = (weaponName: string, damageFormula: string, diceSides?: number) => {
    addRoll(rollDamage(weaponName, damageFormula, diceSides));
  };

  const handleRollHealing = (spellName: string, healingFormula: string, applyModifier: boolean) => {
    const abilityMod = applyModifier
      ? calculateModifier(getSpellcastingAbilityScore(character))
      : 0;
    addRoll(rollHealing(spellName, healingFormula, abilityMod));
  };

  const handleRollBonusDamage = (featureName: string, dice: string) => {
    addRoll(rollDamage(featureName, dice));
    setOpenSmitePicker(null);
  };

  const dismissLatestRoll = useCallback(() => setLatestRoll(null), []);

  const handleClearHistory = () => {
    if (window.confirm('Clear your rolls from this list?')) setRollHistory([]);
  };

  // HP handlers
  const applyHpAmount = (change: typeof applyDamage) => {
    const amount = parseInt(hpAdjustAmount) || 0;
    if (amount <= 0) return;
    applyPlayChange((c) => change(c, amount));
    setHpAdjustAmount('');
  };
  const handleApplyHealing = () => applyHpAmount(applyHealing);
  const handleApplyDamage = () => applyHpAmount(applyDamage);

  const handleSetTempHp = (value: string) => applyPlayChange((c) => setTempHp(c, parseInt(value)));

  const handleLongRest = () => {
    const confirmed = window.confirm(
      'Take a long rest? This restores hit points, hit dice, spell slots and sorcery points, and removes temporary HP.',
    );
    if (confirmed) applyPlayChange(longRest);
  };

  const handleSpellSlotChange = (key: string, delta: number) =>
    applyPlayChange((c) => changeSpellSlot(c, key, delta));

  const handleSorceryPointChange = (delta: number) =>
    applyPlayChange((c) => changeSorceryPoints(c, delta));

  const handleSpendHitDie = (dieSides: number) => {
    const group = getHitDiceGroups(character).find((g) => g.dieSides === dieSides);
    if (!group || group.remaining <= 0) return;
    const result = rollHealing('Hit Die', `1d${dieSides}`, abilityModifiers.constitution);
    addRoll(result);
    applyPlayChange((c) => spendHitDie(c, dieSides, result.total));
  };

  // Export / import
  const exportToPDF = async () => {
    try {
      const { PDFDocument } = await import('pdf-lib');
      const { mapCharacterToPDF, mapCharacterToPDF2024 } = await import('~/utils/pdfFieldMapping');
      const pdfPath =
        pdfVersion === '2024'
          ? '/DnD_2024_Character-Sheet - fillable - V2.pdf'
          : '/dnd_character_sheet_fillable.pdf';
      const mappingFunction = pdfVersion === '2024' ? mapCharacterToPDF2024 : mapCharacterToPDF;
      const pdfResponse = await fetch(pdfPath);
      if (!pdfResponse.ok)
        throw new Error(`Failed to load PDF template: ${pdfResponse.statusText}`);
      const pdfBytes = await pdfResponse.arrayBuffer();
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const form = pdfDoc.getForm();
      const pdfData = mappingFunction({ ...character, class: character.class || '' });
      const smallFontFields =
        pdfVersion === '2024'
          ? [
              'CLASS FEATURES 1',
              'CLASS FEATURES 2',
              'SPECIES TRAITS',
              'FEATS',
              'EQUIPMENT',
              'PERSONALITY',
              'IDEALS',
              'BONDS',
              'FLAWS',
            ]
          : ['Features and Traits', 'Equipment', 'AttacksSpellcasting', 'Backstory'];
      Object.entries(pdfData).forEach(([fieldName, value]) => {
        try {
          if (value === undefined || value === null) return;
          const field = form.getFields().find((f) => f.getName() === fieldName);
          if (!field) return;
          if (typeof value === 'boolean') {
            const checkBox = form.getCheckBox(fieldName);
            if (value) checkBox.check();
            else checkBox.uncheck();
          } else {
            try {
              const textField = form.getTextField(fieldName);
              textField.setText(String(value));
              if (smallFontFields.includes(fieldName)) textField.setFontSize(8);
            } catch {
              /* skip non-text fields */
            }
          }
        } catch {
          /* field missing, continue */
        }
      });
      const pdfBytes2 = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(pdfBytes2)], { type: 'application/pdf' });
      downloadFile(
        blob,
        `${character.characterName}_D&D_Sheet${pdfVersion === '2024' ? '_2024' : ''}.pdf`,
      );
    } catch (error) {
      console.error('Error exporting PDF:', error);
      alert(`Failed to export PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const startEditing = () => setBeforeEdit(character);

  const saveEditing = () => setBeforeEdit(null);

  /** Undoes the edits made since Edit was pressed, and nothing else. */
  const cancelEditing = () => {
    if (beforeEdit) setCharacter(beforeEdit);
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
    latestRoll,
    dismissLatestRoll,
    openSmitePicker,
    setOpenSmitePicker,
    fileInputRef,
    // Derived
    combinedRolls,
    bonusDamageFeatures,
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
    handleRollSavingThrow,
    handleRollSkillCheck,
    handleRollAttack,
    handleRollDamage,
    handleRollHealing,
    handleRollBonusDamage,
    handleClearHistory,
    handleApplyHealing,
    handleApplyDamage,
    handleSetTempHp,
    handleLongRest,
    handleSpendHitDie,
    handleSpellSlotChange,
    handleSorceryPointChange,
    exportToPDF,
    exportToJSON,
    importFromJSON,
  };
}
