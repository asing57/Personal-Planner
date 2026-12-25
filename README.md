# Payday Planner

A planner that runs from payday to payday, for salaried people in India. It shows one amount that is safe to spend
after rent, EMIs, card bills and savings, next to tasks, events, habits and goals.

"Payday Planner" is a working name. The privacy and terms pages are drafts, and payments are switched off.

## Run it on your computer

You need [Node.js](https://nodejs.org) 24.15 or newer in the 24 line, and Git.

```powershell
git clone https://github.com/asing57/Personal-Planner.git
```

```powershell
cd Personal-Planner
```

```powershell
npm install
```

```powershell
npm start
```

Open http://localhost:4200 and choose **Try with sample data**. No account is needed. Sample data stays in memory and
is gone after a reload.

Do not enter real personal or money details: the connected database is a test project.

## Tests

| Command | What it checks |
|---|---|
| `npm test` | Money rules, dates and quick add |
| `npm run test:security` | One user cannot reach another user's rows, in a local in-memory database |
| `npm run test:functions` | Server functions, against stand-ins |
| `npm run test:e2e` | The whole app in Google Chrome, which must be installed |

`npm run test:security:live` needs private test accounts and works only for the owner.

## Read more

- [Product brief](docs/SPEC.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Design](docs/DESIGN.md)
- [Going live and known problems](docs/GO_LIVE.md)
