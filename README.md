<p align="center">
  <img src="app/assets/logo.png" alt="Sabão do Ingá logo" width="420">
</p>

# Sabão do Ingá

Credit sales and collection app for a door-to-door seller of cleaning products who serves several towns. Built with React Native (Expo), with an optional Node.js server.

The app replaces the paper card used for store credit (_fiado_): it keeps customers and purchases on the phone, works offline, shows who owes money in each town, and sends a morning reminder when there is someone to collect from. The server keeps a copy of the data and carries it to another device.

> The app interface is in Brazilian Portuguese.

---

## Features

| Feature                | Description                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payments               | Full or partial payment; the remaining balance can get a new due date; a payment saved by mistake can be corrected or deleted                       |
| Rescheduling           | Moves the collection date, keeps the history and suggests the next day that already has a collection in that town; can be undone                    |
| Phone reminders        | Local notification on collection days, at the chosen time and with the chosen sound, no internet needed                                             |
| Towns and customers    | Home screen with search and an A to Z list; customer record with address, phone, CPF (Brazilian tax ID) and the last digit of the Bolsa Família card |
| Customer page          | It is the card itself, laid out like the paper one; the newest comes first and, once everything is paid, a blank one appears                        |
| Purchase card          | Type the quantity in the box and the price fills in by itself; the price can also be typed; due in 30 days by default                               |
| Product type           | Records which soap or softener scent the customer uses: tap the box next to the name, then pick or type; with two or more units, mark several scents and how many of each                                             |
| WhatsApp message       | Text prepared according to the due date, editable before WhatsApp opens                                                                             |
| Products and prices    | Add, edit, remove and drag to reorder; add, fix and delete the scents of each product; saved cards keep the old price                               |
| Summary                | Total receivable, received, overdue and rescheduled; tapping opens the towns and, inside each one, the customers. Amount per town                   |
| Cash sales             | Separate tab for what was paid on the spot, with no customer; never mixed with store credit                                                         |
| What I sold            | Quantity and amount of each product and type, by day, week or month; everything, credit only or cash only                                           |
| File backup            | Saves all data to a .vcf file in a Sabão do Ingá folder on the phone, like a contacts export, and restores it                                                                                                            |
| Sync                   | Optional: sends changes to the server when there is internet and receives those from another device                                                 |

---

## Screenshots

The customers shown on the screens are fictitious.

| Towns | Customer | Card products |
| ----- | -------- | ------------- |
| ![Towns](docs/screenshots/cidades.jpg) | ![Customer](docs/screenshots/cliente.jpg) | ![Card products](docs/screenshots/produtos-do-cartao.jpg) |

| Rescheduling | Summary | What I sold |
| ------------ | ------- | ----------- |
| ![Rescheduling](docs/screenshots/repassar.jpg) | ![Summary](docs/screenshots/resumo.jpg) | ![What I sold](docs/screenshots/vendidos.jpg) |

---

## API Endpoints

| Method | Endpoint       | Token | Description                                                                        |
| ------ | -------------- | ----- | ---------------------------------------------------------------------------------- |
| GET    | `/saude`       | No    | Health check                                                                       |
| POST   | `/entrar`      | No    | Receives `login` and `password` and returns the token (up to 10 attempts a minute) |
| POST   | `/sair`        | Yes   | Revokes the token that was sent                                                    |
| POST   | `/sincronizar` | Yes   | Receives the device's changes and returns what is new since the last `cursor`      |

The token goes in the `Authorization: Bearer <token>` header.

**How sync resolves conflicts:** every town, customer, card and product carries the time of its last change. If the same card is changed on two offline phones, the most recent change of the whole card wins.

---

## Project Structure

```
├── app/                        # Mobile app (Expo)
│   ├── assets/                 # Logo, mascot and icons
│   ├── src/
│   │   ├── app/                # Screens (Expo Router)
│   │   │   ├── (tabs)/         # Towns (home), Cash sales, Summary and Products
│   │   │   ├── cidade/[id].tsx # Customers of a town
│   │   │   ├── cliente/[id].tsx
│   │   │   ├── venda.tsx       # New customer and card
│   │   │   ├── lista/[tipo].tsx
│   │   │   ├── vendidos.tsx    # How much of each product was sold
│   │   │   ├── avisos.tsx      # Reminder time and sound
│   │   │   └── ajustes.tsx     # File backup and server
│   │   ├── components/         # Buttons, calendar and sheets
│   │   └── lib/
│   │       ├── domain.ts       # Business rules: dates, amounts, route and reminders
│   │       ├── store.ts        # In-memory data and saving to the device
│   │       ├── storage.ts      # SQLite on the phone (storage.web.ts in the browser)
│   │       ├── sync.ts         # Talks to the server
│   │       ├── reminders.ts    # Collection day reminders
│   │       └── backup.ts       # File backup
│   ├── test/
│   ├── app.json                # App name, icon and identifier
│   └── eas.json                # APK build
├── server/                     # Server (Fastify)
│   ├── src/
│   │   ├── app.ts              # Routes and validation
│   │   ├── db.ts               # Database, passwords and sync
│   │   ├── criar-usuario.ts    # Command that creates users
│   │   └── index.ts
│   └── test/
└── docs/screenshots/
```

---

## Technologies

**App**

- React Native 0.88 and Expo SDK 58
- TypeScript
- Expo Router: navigation
- expo-sqlite: on-device database
- expo-notifications: local reminders
- expo-secure-store: stores the access token
- Reanimated and Gesture Handler: animations and gestures
- Zustand: app state

**Server**

- Node.js 24 or newer, which runs TypeScript directly
- Fastify 5, with `@fastify/cors` and `@fastify/rate-limit`
- SQLite, through Node's own `node:sqlite` module (still experimental)

---

## How to Run

**1. Clone the repository**

```bash
git clone https://github.com/lucsemanoel/sabao-do-inga.git
cd sabao-do-inga
```

**2. Open the app**

```bash
cd app
npm install
npx expo start --go
```

Scan the QR code with Expo Go, with the phone on the same network as the computer. To see it in the browser, use `npm run web`; there are no reminders there, and the data stays in the browser itself.

**3. Start the server (optional)**

In another terminal, from the project root:

```bash
cd server
npm install
npm run criar-usuario
npm start
```

| Variable  | Default        | Purpose                                             |
| --------- | -------------- | --------------------------------------------------- |
| `PORT`    | `3333`         | Server port                                         |
| `HOST`    | `0.0.0.0`      | Address it listens on                               |
| `DB_PATH` | `dados.sqlite` | Database file; use a disk that is not wiped         |
| `ORIGINS` | empty          | Origins allowed for the browser, separated by comma |

In the app, the account is connected in **Resumo > Cópia dos dados** (Summary > Data copy).

**4. Build the APK**

Requires an [expo.dev](https://expo.dev) account with access to the project. The APK is built in the cloud, and the download link appears at the end.

```bash
npm install -g eas-cli
cd app
eas login --device
eas build --platform android --profile celular
```

---

## Handling Customer Data

The app stores the name, address, phone, CPF, debts and last digit of the Bolsa Família card of real people.

**How the project protects it**

- The server has no open sign-up: users are created only by the `criar-usuario` command.
- Passwords are stored with scrypt and tokens with SHA-256, never in plain text. Changing the password disconnects the devices.
- Each user can only access their own records.
- The database and `.env` files are in `.gitignore`.

**What is up to whoever runs it**

- Publish the server only over HTTPS. The APK is not set up for `http://` addresses.
- Back up the database file and limit who can access it.
- Use a screen lock on the phone: the app does not encrypt the on-device database.
- The file backup is not encrypted either. Keep it somewhere private and do not send it to other people.
- Never use real customers in screenshots, tests or examples.

**When a customer is deleted:** name, phone, CPF, address and purchases are erased from the phone and, on the next sync, from the server and the other devices. Only a code with no personal data remains, used to announce the deletion. File backups and database copies made earlier still hold the data: delete the ones you no longer need, because restoring an old copy can also bring the customer back.

---

## Tests

From the project root, after running `npm install` in each folder:

```bash
# App
cd app
npm test
npm run typecheck

# Server
cd ../server
npm test
npm run typecheck
```

| Where     | What the tests cover                                                                                                                            |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`    | Dates, amounts, CPF and phone masks, partial and corrected payments, rescheduling, collection order, reminders, messages and file backup         |
| `server/` | Login, isolation between users, conflicts, deletions, pagination and validation of incoming data                                                 |

The tests do not open the screens. Keyboard, gestures, reminders and offline use must be checked on a phone.

---

## License

The code is public for reference and portfolio purposes, with all rights reserved: copying, using or distributing it without permission is not allowed. The name, logo and mascot belong to the owner of the Sabão do Ingá brand. See the [LICENSE](LICENSE) file.

---

## Author

- [Lucas Emanoel da Silva Freitas](https://www.linkedin.com/in/lucas-emanoel-38a440238/)

---

[Leia em Português](README.pt-br.md)
