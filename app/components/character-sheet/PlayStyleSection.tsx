import { bodyText, headingText, textareaBase } from '~/utils/theme';

interface PlayStyleSectionProps {
  playStyle?: string;
  isEditing: boolean;
  onChange: (value: string) => void;
}

/** Advice on playing the build. Hidden when there is none, except in edit mode. */
export default function PlayStyleSection({
  playStyle,
  isEditing,
  onChange,
}: PlayStyleSectionProps) {
  if (!isEditing && !playStyle?.trim()) return null;

  return (
    <div>
      <h3 className={`text-lg font-bold mb-4 ${headingText}`}>Play Style</h3>
      {isEditing ? (
        <textarea
          aria-label="Play Style"
          value={playStyle ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full min-h-32 ${textareaBase}`}
        />
      ) : (
        <p className={`text-sm whitespace-pre-line break-words ${bodyText}`}>{playStyle}</p>
      )}
    </div>
  );
}
