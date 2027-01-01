# D&D AI Character Creator

An AI-powered D&D 5e character generator with an interactive, D&D Beyond-style character sheet UI built with React Router and React.

## Features

- 🤖 **AI-Powered Generation**: Generate complete D&D 5e characters using OpenRouter AI with a simple text prompt
- 📋 **Interactive Character Sheet**: View and edit character details in a beautifully designed D&D Beyond-inspired UI
- 🎨 **Dark Theme UI**: Orange and gray color scheme matching the classic D&D Beyond aesthetic
- ✏️ **Full Editability**: Modify all character stats, skills, proficiencies, equipment, and traits
- 📊 **Comprehensive Character Data**: Includes ability scores, skills, saving throws, attacks, inventory, and personality traits
- 🎯 **Tab-Based Organization**: Actions, Spells, Inventory, and Features tabs for organized character information
- 📄 **Responsive Design**: Works on phones, tablets and desktops. On phones, a bottom bar switches between sections, hit points stay pinned to the top, and dice results appear over whatever is open
- 💾 **Restores Your Character**: The last character comes back after a reload, on the same device

## Components

### Routes

- **`/character-generator`** - Main character generation interface. Input API key and character description to generate new characters.
- **`/character-sheet`** - Interactive character sheet display (accessed after generation)

### Sub-Components (`app/components/`)

- **`AbilityScoreBox.tsx`** - Displays ability scores (STR, DEX, CON, INT, WIS, CHA) with modifiers
- **`SkillRow.tsx`** - Individual skill row with proficiency checkbox and value input
- **`SavingThrowSection.tsx`** - Organized saving throws with proficiency toggles
- **`AttackEntry.tsx`** - Weapon/attack entries with attack bonus and damage fields

## Getting Started

### Prerequisites

- **Node 22.** With nvm, run `nvm use` (it reads `.nvmrc`).
- **pnpm 9.** Run `corepack enable` once; the `packageManager` field in `package.json` then
  supplies the right pnpm version.

If you installed this project with npm before, delete every `node_modules` folder (the root and
`owlbear-extension/`) before the first `pnpm install`.

### Installation

One install at the root installs the app and the Owlbear extension (a pnpm workspace):

```bash
pnpm install
```

### Development

Start the development server, then open [http://localhost:5173](http://localhost:5173):

```bash
pnpm dev
```

In Claude Code, the launch configuration `dnd-app` starts the same server on Linux and macOS;
on Windows use `dnd-app-windows`.

## Checks

The same checks run on every pull request into `master` (the `ci` check), and must pass before
it can merge. Run them all locally, in the same order, with:

```bash
pnpm check
```

Or one at a time:

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `pnpm typecheck`    | Type checks the app, the tests and the Owlbear extension        |
| `pnpm lint`         | ESLint (typescript-eslint) over the whole repo                  |
| `pnpm format`       | Rewrites files with Prettier                                    |
| `pnpm format:check` | Lists files Prettier would change, without changing them        |
| `pnpm test`         | Runs every test in `tests/` once (Vitest)                       |
| `pnpm build`        | Production build of the app                                     |
| `pnpm build:obr`    | Builds the Owlbear Rodeo extension into `public/obr/`           |
| `pnpm test:e2e`     | Builds the app and tests layout, touch and restore in a browser |
| `pnpm run audit`    | Fails on high or critical advisories in production dependencies |

Use `pnpm run audit`, not `pnpm audit`: plain `pnpm audit` runs pnpm's built-in command
without `--prod --audit-level high`, so it also reports development and low-level advisories.

The browser tests need Chromium. Install it once with `pnpm exec playwright install chromium`,
or point `PLAYWRIGHT_CHROMIUM_PATH` at a browser that is already installed. Emulated phones don't
behave exactly like Safari on an iPhone, so try layout changes on a real one too.

### Audit failures

The audit covers production dependencies only, so development tools don't block a merge.

- **A new advisory turns CI red**: fix it in its own pull request, by updating or replacing the
  dependency.
- **An advisory has no fix yet**: add its ID to `pnpm.auditConfig.ignoreCves` (a CVE ID) or
  `pnpm.auditConfig.ignoreGhsas` (a GHSA ID) in `package.json`. Do it only in a pull request
  that names the advisory, says why it doesn't affect this app, and gives a date to look at it
  again. Remove the entry once a fix ships.

### Branch protection

Set once by hand, after the `ci` check has run at least once: GitHub → **Settings** →
**Branches** → add a rule for `master`:

- **Require a pull request before merging**: on, with 0 required approvals.
- **Require status checks to pass before merging**: on, with `ci` required, and **Require
  branches to be up to date before merging** on.
- **Do not allow bypassing the above settings**: on.
- **Allow force pushes** and **Allow deletions**: off.

## Usage

1. **Navigate to the Character Generator** (`/character-generator`)
2. **Pick a model** - "Free models (default)" costs nothing; "Claude Sonnet 5.6 (paid)" writes better characters and spends OpenRouter credit. The choice resets each visit.
3. **Enter your OpenRouter API Key** (only if the site has no shared key, or you want to use your own) - click "Input your own OpenRouter API key?". Get one at [openrouter.ai](https://openrouter.ai/app/keys)
4. **Describe your character** - E.g., "A cunning rogue with a mysterious past" or "A noble fighter with high charisma"
5. **Click "Generate Character"** - AI will create a complete D&D 5e character
6. **View the Character Sheet** - Automatically opens the interactive character sheet
7. **Edit as needed** - Click the "Edit" button to modify any character stats
8. **Save your changes** - Click the "Save" button to persist edits
9. **Level up** - Click the "Level Up" button on the sheet. Level-ups start on the free models; you can pick another model before submitting

### Your last character

The browser keeps the last character you opened, including damage, spell slots and saved edits,
and reopens it after a reload. It keeps **one**: opening, generating or importing another replaces
it. It stays on that device, and browsers can clear it (Safari may after about 7 days without a
visit), so export characters you care about as JSON.

### Exports

- **JSON** holds the whole character, including the play style. **Import JSON** brings it all back.
- **PDF** fills in the 2024 or the original sheet. The play style goes ahead of the features, or on
  an extra page at the end when the features need the room.

## Character Sheet Features

### Left Sidebar

- **Ability Scores**: STR, DEX, CON, INT, WIS, CHA with modifiers
- **Quick Stats**: AC, Initiative, Hit Points (current/max/temp)
- **Other Stats**: Speed, Proficiency Bonus, Hit Dice
- **Saving Throws**: All 6 ability saves with proficiency toggles

### Center Area

- **Skills**: All 18 D&D 5e skills with proficiency toggles and bonus values
- **Tabs**:
  - **Actions**: Suggested play style for the build, plus weapons and attacks with attack bonuses and damage
    - Write damage as `1d8 + 3 slashing + 1d6 fire`. Every part is rolled, except notes in (brackets). If the text can't be read, the sheet says so and rolls nothing
    - Attacks with a save, such as `DC 13 DEX`, show the save and roll only their damage
    - Divine Smite and Eldritch Smite spend the spell slot you choose
    - Tap anywhere on a skill, save, ability, attack or initiative to roll it
    - At 0 hit points the sheet says so and offers **Death save**. Tap the state to set marks by hand. Damage, crits and healing count as the rules say
    - **Undo** takes back the last changes to hit points, death saves, concentration, spell slots, sorcery points, hit dice and long rests, up to 10. That includes casting a spell
    - Switch on conditions, exhaustion and Inspiration under your hit points. Each condition has a short reminder (2024 rules). They don't change your rolls
    - Choose Advantage or Disadvantage at the top before a d20 roll. It goes back to Normal after one roll
    - Natural 20s and 1s are marked. A natural 20 on an attack turns on its **Crit** switch, which doubles the dice of its damage, Sneak Attack and smites until your next attack roll. You can also turn it on or off yourself
  - **Spells**: Spells by level, with how many spell slots and sorcery points are left
    - Open a spell and press **Cast** to choose a slot. Rituals and **No slot** spend nothing, and cantrips are cast at once
    - Damage and healing follow the slot you chose, and cantrips follow your level. When the sheet can't tell how a spell grows, it says so and keeps the spell's own dice
    - The spell you concentrate on stays in view at the top. Taking damage offers the Constitution save with its DC, and casting another concentration spell warns you first. Tap it to mark a save by hand or end it. Conditions that end concentration only remind you
  - **Inventory**: Currency (CP, SP, EP, GP, PP) and equipment list
  - **Features**: Class features, racial traits, and other special abilities

### Right Sidebar

- **Character Details**: Alignment and Experience Points
- **Personality Traits**: Personality, Ideals, Bonds, and Flaws

## Technologies Used

- **React 19** - UI framework
- **React Router 7** - Routing and SSR
- **TypeScript** - Type safety
- **Tailwind CSS 4** - Styling
- **Lucide React** - Icons
- **Vite** - Build tool
- **OpenRouter API** - AI character generation

## Environment Setup

No environment file is needed to run locally. Each player can enter their own OpenRouter API key
in the app; it is sent with their request and never stored on the server.

To let players generate without a key of their own, set `OPENROUTER_API_KEY` on the server.
Players who leave the field blank then use this shared key; anyone who enters a key still uses
their own. The shared key never reaches the browser: the page only learns that one exists.

Players on the shared key can also pick the paid Claude Sonnet 5.6, which spends the shared
credit (roughly 14¢ per character, estimated). Set a credit limit on the shared key in
OpenRouter (Settings → Keys) so a busy day can't drain it.

- **Locally**: put `OPENROUTER_API_KEY=sk-or-v1-...` in a `.env` file at the repo root (it is
  git-ignored), or export it in your shell before `pnpm dev`.
- **Vercel**: Project → Settings → Environment Variables → add `OPENROUTER_API_KEY`, then
  redeploy.

## Future Enhancements

- [ ] Multi-character management
- [ ] Spell selection and management
- [ ] Advanced action economy tracking
- [ ] Dice roller integration
- [ ] Character sharing and collaboration
- [ ] Import from D&D Beyond JSON

## API Integration

### Character Generation Endpoint

The app uses `/api/character` endpoint (via `app/routes/api.character.tsx`) to:

1. Receive the character prompt and the player's OpenRouter API key (or use the server's `OPENROUTER_API_KEY`)
2. Make **one** call to the chosen model: the free models (GLM 5.3, with free fallbacks) or Claude Sonnet 5.6. Only models listed in `app/utils/models.ts` can be called. The model returns a compact draft: ability scores, proficiency lists and spell names, with no calculated numbers. For a level-up, it returns only what changes.
3. Complete the character on the server: calculate the modifiers, skills, saves, initiative, proficiency bonus and spell DC, and fill in each spell's details from the [D&D 5e SRD API](https://www.dnd5eapi.co) (looked up in parallel and cached)
4. Return the finished character JSON

## License

This project is open source and available under the MIT License.
