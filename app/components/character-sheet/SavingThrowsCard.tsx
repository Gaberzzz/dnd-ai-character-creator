import type { CharacterData } from '~/types/character';
import { card, headingText } from '~/utils/theme';
import { ProficientRow } from './RollRow';

interface SavingThrowsCardProps {
  savingThrows: CharacterData['savingThrows'];
  handleRollSavingThrow: (throwName: string, modifier: string) => void;
}

const SAVES = ['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma'];

/** Phones only: every save in one place, since the DM asks for them without warning. */
export default function SavingThrowsCard({
  savingThrows,
  handleRollSavingThrow,
}: SavingThrowsCardProps) {
  const saves = SAVES.flatMap((name) => {
    const key = name.toLowerCase();
    const save = savingThrows?.[key];
    return save ? [{ name, key, save }] : [];
  });
  if (saves.length === 0) return null;

  return (
    <div className={`${card} sm:hidden`}>
      <h3 className={`text-xs font-bold uppercase mb-2 ${headingText}`}>Saving Throws</h3>
      <div className="grid grid-cols-2 gap-2">
        {saves.map(({ name, key, save }) => (
          <ProficientRow
            key={key}
            label={`Roll ${name} Save`}
            // The full names don't fit in two columns.
            name={name.slice(0, 3).toUpperCase()}
            value={save.value}
            proficient={save.proficient}
            onRoll={() => handleRollSavingThrow(key, save.value)}
          />
        ))}
      </div>
    </div>
  );
}
