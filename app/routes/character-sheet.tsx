import { useCharacterSheet } from '~/hooks/useCharacterSheet';
import CharacterSheetHeader from '~/components/character-sheet/CharacterSheetHeader';
import CombatStatsBar from '~/components/character-sheet/CombatStatsBar';
import LeftStatsPanel from '~/components/character-sheet/LeftStatsPanel';
import MentalStatsPanel from '~/components/character-sheet/MentalStatsPanel';
import RollHistoryInlinePanel from '~/components/character-sheet/RollHistoryInlinePanel';
import ActionsTab from '~/components/character-sheet/ActionsTab';
import SpellsTab from '~/components/character-sheet/SpellsTab';
import InventoryTab from '~/components/character-sheet/InventoryTab';
import FeaturesTab from '~/components/character-sheet/FeaturesTab';
import BackgroundTab from '~/components/character-sheet/BackgroundTab';
import BottomNav from '~/components/character-sheet/BottomNav';
import RollModeBar from '~/components/character-sheet/RollModeBar';
import RollProblem from '~/components/character-sheet/RollProblem';
import RollToast from '~/components/character-sheet/RollToast';
import StatusBar from '~/components/character-sheet/StatusBar';
import VitalsStrip from '~/components/character-sheet/VitalsStrip';
import { SECTION_LABELS, TABS, type Section } from '~/utils/sheetSections';
import type { CharacterData } from '~/types/character';
import { pageBg, cardBg, cardBorder, tabActive, tabInactive, divider } from '~/utils/theme';

interface CharacterSheetProps {
  character: CharacterData;
  onBack?: () => void;
  /** Called with the character as shown, including edits and imports made on the sheet. */
  onLevelUp?: (character: CharacterData) => void;
  /** Called with the character to keep, without any unsaved edits, whenever it changes. */
  onCommit?: (character: CharacterData) => void;
}

export default function CharacterSheet({
  character: initialCharacter,
  onBack,
  onLevelUp,
  onCommit,
}: CharacterSheetProps) {
  const sheet = useCharacterSheet(initialCharacter, onCommit);

  // Phones show one section at a time. Wider screens show everything, so the parts are hidden
  // with classes, never unmounted: turning the phone keeps whatever was typed.
  const phoneSection = (visible: boolean) => (visible ? '' : 'max-sm:hidden');
  const goToSection = (section: Section) => {
    sheet.selectSection(section);
    window.scrollTo(0, 0);
  };

  return (
    <div
      className={`min-h-screen max-xl:flex max-xl:flex-col ${pageBg} max-sm:pb-[calc(4.5rem+env(safe-area-inset-bottom))]`}
    >
      {/* Header */}
      <div className={`${cardBg} border-b ${divider} shadow-lg`}>
        <div className="w-full px-4 sm:px-6 py-3 sm:py-4">
          <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
            <CharacterSheetHeader
              character={sheet.character}
              isEditing={sheet.isEditing}
              startEditing={sheet.startEditing}
              saveEditing={sheet.saveEditing}
              cancelEditing={sheet.cancelEditing}
              setCharacter={sheet.setCharacter}
              pdfVersion={sheet.pdfVersion}
              setPdfVersion={sheet.setPdfVersion}
              onBack={onBack}
              onLevelUp={onLevelUp && (() => onLevelUp(sheet.character))}
              fileInputRef={sheet.fileInputRef}
              exportToPDF={sheet.exportToPDF}
              exportToJSON={sheet.exportToJSON}
              importFromJSON={sheet.importFromJSON}
              handleCharacterChange={sheet.handleCharacterChange}
              handleLongRest={sheet.handleLongRest}
            />
            {/* Below desktop width the vitals strip shows these, except the fields to edit them. */}
            <div className={`xl:flex-shrink-0 ${sheet.isEditing ? '' : 'max-xl:hidden'}`}>
              <CombatStatsBar
                character={sheet.character}
                isEditing={sheet.isEditing}
                calculatedInitiative={sheet.calculatedInitiative}
                hpAdjustAmount={sheet.hpAdjustAmount}
                setHpAdjustAmount={sheet.setHpAdjustAmount}
                editingTempHp={sheet.editingTempHp}
                setEditingTempHp={sheet.setEditingTempHp}
                handleCharacterChange={sheet.handleCharacterChange}
                handleApplyHealing={sheet.handleApplyHealing}
                handleApplyDamage={sheet.handleApplyDamage}
                handleSetTempHp={sheet.handleSetTempHp}
                onStartTempHp={sheet.handleStartTempHp}
                damageCrit={sheet.damageCrit}
                onRollInitiative={sheet.handleRollInitiative}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Pinned. While editing it comes first, so that Save and Cancel are always on screen. */}
      <div data-pinned className={`sticky top-0 z-30 ${sheet.isEditing ? 'order-first' : ''}`}>
        <div className="xl:hidden">
          <VitalsStrip
            character={sheet.character}
            isEditing={sheet.isEditing}
            calculatedInitiative={sheet.calculatedInitiative}
            hpAdjustAmount={sheet.hpAdjustAmount}
            setHpAdjustAmount={sheet.setHpAdjustAmount}
            handleApplyHealing={sheet.handleApplyHealing}
            handleApplyDamage={sheet.handleApplyDamage}
            handleSetTempHp={sheet.handleSetTempHp}
            onStartTempHp={sheet.handleStartTempHp}
            damageCrit={sheet.damageCrit}
            onRollInitiative={sheet.handleRollInitiative}
            saveEditing={sheet.saveEditing}
            cancelEditing={sheet.cancelEditing}
          />
        </div>
        {!sheet.isEditing && (
          <StatusBar
            character={sheet.character}
            undoLabel={sheet.undoLabel}
            onUndo={sheet.handleUndo}
            onRollDeathSave={sheet.handleRollDeathSave}
            onSetDeathSaves={sheet.handleSetDeathSaves}
            onSetStable={sheet.handleSetStable}
            onNotDead={sheet.handleNotDead}
            onRollConcentrationSave={sheet.handleRollConcentrationSave}
            onResolveSave={sheet.handleResolveSave}
            onEndConcentration={sheet.handleEndConcentration}
            onToggleCondition={sheet.handleToggleCondition}
            onSetExhaustion={sheet.handleSetExhaustion}
            onToggleInspiration={sheet.handleToggleInspiration}
          >
            <RollModeBar mode={sheet.rollMode} onChange={sheet.setRollMode} />
          </StatusBar>
        )}
        {/* Desktop shows the roll history beside the sheet instead. */}
        <div className="xl:hidden">
          <RollToast
            roll={sheet.latestRoll}
            rollNotice={sheet.rollNotice}
            onDismiss={sheet.dismissLatestRoll}
            onPhones={
              sheet.section === 'rolls' ? 'push' : sheet.section === 'stats' ? 'bottom' : undefined
            }
          />
        </div>
      </div>

      {/* Main Content: one column on phones, two on tablets, four on desktop */}
      <div className="w-full px-4 sm:px-6 py-4 sm:py-6">
        <div className="grid grid-cols-1 sm:max-xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] xl:grid-cols-12 gap-3 sm:gap-6">
          {/* Left Column — STR / DEX / CON + stats */}
          <div className={`min-w-0 xl:col-span-2 ${phoneSection(sheet.section === 'stats')}`}>
            <LeftStatsPanel
              character={sheet.character}
              isEditing={sheet.isEditing}
              abilityModifiers={sheet.abilityModifiers}
              proficiencyBonus={sheet.proficiencyBonus}
              handleCharacterChange={sheet.handleCharacterChange}
              handleRollAbilityCheck={sheet.handleRollAbilityCheck}
              handleSkillChange={sheet.handleSkillChange}
              handleSkillBonusChange={sheet.handleSkillBonusChange}
              handleRollSkillCheck={sheet.handleRollSkillCheck}
              handleSavingThrowChange={sheet.handleSavingThrowChange}
              handleSavingThrowBonusChange={sheet.handleSavingThrowBonusChange}
              handleRollSavingThrow={sheet.handleRollSavingThrow}
              parseModifier={sheet.parseModifier}
              handleSpendHitDie={sheet.handleSpendHitDie}
            />
          </div>

          {/* Center Column — INT / WIS / CHA */}
          <div
            className={`min-w-0 xl:col-span-2 sm:max-xl:col-start-1 ${phoneSection(sheet.section === 'stats')}`}
          >
            <MentalStatsPanel
              character={sheet.character}
              isEditing={sheet.isEditing}
              abilityModifiers={sheet.abilityModifiers}
              handleCharacterChange={sheet.handleCharacterChange}
              handleRollAbilityCheck={sheet.handleRollAbilityCheck}
              handleSkillChange={sheet.handleSkillChange}
              handleSkillBonusChange={sheet.handleSkillBonusChange}
              handleRollSkillCheck={sheet.handleRollSkillCheck}
              handleSavingThrowChange={sheet.handleSavingThrowChange}
              handleSavingThrowBonusChange={sheet.handleSavingThrowBonusChange}
              handleRollSavingThrow={sheet.handleRollSavingThrow}
            />
          </div>

          {/* Right Column — Tabs */}
          <div
            className={`min-w-0 xl:col-span-5 sm:max-xl:col-start-2 sm:max-xl:row-start-1 sm:max-xl:row-span-2 ${phoneSection(sheet.section === sheet.activeTab)}`}
          >
            <div
              className={`${cardBg} rounded-lg shadow-lg ${cardBorder} flex flex-col xl:h-[80vh] xl:min-h-[400px]`}
            >
              {/* Tab bar — pinned */}
              <div className={`max-sm:hidden border-b ${divider} flex-shrink-0`}>
                <div className="flex flex-wrap">
                  {TABS.map((tab) => (
                    <button
                      key={tab}
                      onClick={() => sheet.selectSection(tab)}
                      className={`px-3 xl:px-4 2xl:px-6 py-3 any-pointer-coarse:min-h-11 text-sm font-medium transition-colors ${
                        sheet.activeTab === tab ? tabActive : tabInactive
                      }`}
                    >
                      {SECTION_LABELS[tab]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab content — scrollable */}
              <div className="p-4 xl:p-6 xl:overflow-y-auto flex-1">
                {sheet.activeTab === 'actions' && (
                  <ActionsTab
                    character={sheet.character}
                    isEditing={sheet.isEditing}
                    openSmitePicker={sheet.openSmitePicker}
                    setOpenSmitePicker={sheet.setOpenSmitePicker}
                    handleCharacterChange={sheet.handleCharacterChange}
                    handleAttackChange={sheet.handleAttackChange}
                    handleAddAttack={sheet.handleAddAttack}
                    handleDeleteAttack={sheet.handleDeleteAttack}
                    handleAddCantrip={sheet.handleAddCantrip}
                    handleDeleteCantrip={sheet.handleDeleteCantrip}
                    handleRollAttack={sheet.handleRollAttack}
                    handleRollDamage={sheet.handleRollDamage}
                    handleRollHealing={sheet.handleRollHealing}
                    handleCast={sheet.handleCast}
                    lastCast={sheet.lastCast}
                    handleRollBonusDamage={sheet.handleRollBonusDamage}
                    handleRollSmite={sheet.handleRollSmite}
                    critSwitches={sheet.critSwitches}
                    onToggleCrit={sheet.handleToggleCrit}
                  />
                )}
                {sheet.activeTab === 'spells' && (
                  <SpellsTab
                    character={sheet.character}
                    isEditing={sheet.isEditing}
                    handleAddSpell={sheet.handleAddSpell}
                    handleDeleteSpell={sheet.handleDeleteSpell}
                    handleCharacterChange={sheet.handleCharacterChange}
                    handleRollAttack={sheet.handleRollAttack}
                    handleRollDamage={sheet.handleRollDamage}
                    handleRollHealing={sheet.handleRollHealing}
                    handleCast={sheet.handleCast}
                    lastCast={sheet.lastCast}
                    handleSpellSlotChange={sheet.handleSpellSlotChange}
                    handleSorceryPointChange={sheet.handleSorceryPointChange}
                    critSwitches={sheet.critSwitches}
                    onToggleCrit={sheet.handleToggleCrit}
                  />
                )}
                {sheet.activeTab === 'inventory' && (
                  <InventoryTab
                    character={sheet.character}
                    isEditing={sheet.isEditing}
                    handleCharacterChange={sheet.handleCharacterChange}
                  />
                )}
                {sheet.activeTab === 'features' && (
                  <FeaturesTab
                    character={sheet.character}
                    isEditing={sheet.isEditing}
                    expandedFeatures={sheet.expandedFeatures}
                    toggleFeatureExpanded={sheet.toggleFeatureExpanded}
                    handleCharacterChange={sheet.handleCharacterChange}
                    handleFeatureChange={sheet.handleFeatureChange}
                    handleAddFeature={sheet.handleAddFeature}
                    handleDeleteFeature={sheet.handleDeleteFeature}
                  />
                )}
                {sheet.activeTab === 'background' && (
                  <BackgroundTab
                    character={sheet.character}
                    isEditing={sheet.isEditing}
                    handleCharacterChange={sheet.handleCharacterChange}
                  />
                )}
              </div>
            </div>
          </div>
          {/* Roll History — inline rightmost panel */}
          <div
            className={`min-w-0 xl:col-span-3 sm:max-xl:col-span-2 ${phoneSection(sheet.section === 'rolls')}`}
          >
            <RollHistoryInlinePanel
              rolls={sheet.combinedRolls}
              onClearHistory={sheet.handleClearHistory}
              addRoll={sheet.addRoll}
            />
          </div>
        </div>
      </div>

      {/* Desktop has no pop-up, so screen readers hear the result from here. */}
      <div role="status" className="sr-only max-xl:hidden">
        {sheet.latestRoll && (
          <p key={sheet.latestRoll.id}>
            {sheet.latestRoll.name}: {sheet.latestRoll.breakdown}. {sheet.rollNotice}
          </p>
        )}
      </div>
      {/* Changes that aren't rolls, such as dying or an undo. Always there, so each is read. */}
      <div aria-live="polite" data-status-notice className="sr-only">
        <p key={sheet.statusNotice.id}>{sheet.statusNotice.text}</p>
      </div>
      <RollProblem problem={sheet.rollProblem} onDismiss={sheet.dismissRollProblem} />
      <BottomNav section={sheet.section} onSelect={goToSection} />
    </div>
  );
}
