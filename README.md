# SkinCheck

**Smart skincare, better decisions.** A brand-neutral website that explains skincare ingredients, finds overlaps between products and helps plan a morning and evening routine.

University project. General information only, not medical advice.

| Part | Technology |
|---|---|
| Client side | React + Vite |
| Server side | Node.js + Express.js |
| Database | PostgreSQL |
| Sign-in | Google OAuth 2.0, or email with a hashed password |

## Quick look, no install

**Try it online: <https://final-innovation-ass.github.io/ASS-project/>**

Unzip the project, open the `preview` folder and double-click `index.html`. It has the same pages and the same rule engine, but it runs only in your browser, without a server or database. You can create accounts and sign in; they are saved in that browser only, so use a made-up email and password. **The preview is for a quick look. The real website is the one below.**

After changing the code, run `npm run build:preview` to update it.

## Where are the HTML, CSS and JavaScript?

| Language | File | Job |
|---|---|---|
| HTML | `client/index.html` | The page that loads the website |
| CSS | `client/src/styles.css` | All colours, fonts and layout |
| JavaScript (client) | `client/src/` | Pages and buttons. `.jsx` is JavaScript with HTML-like tags, used by React |
| JavaScript (server) | `server/src/` | API, sign-in and rule engine |

The files in `preview/` are generated from these, so edit the files above instead.

## Run it on your computer

You need [Node.js 22 or newer](https://nodejs.org) and [Docker Desktop](https://www.docker.com/products/docker-desktop/) (it runs PostgreSQL for you).

1. Copy `.env.example` to a new file named `.env`.
2. Run these commands in the project folder:

```bash
npm install
```

```bash
docker compose up -d db
```

```bash
npm run dev
```

3. Open <http://localhost:5173>. Tables, ingredients and demo accounts are created on the first start.

No Docker? Install PostgreSQL, create a user and database named `skincheck`, and put your password in `DATABASE_URL`.

## Turn on Google sign-in

1. Open the [Google Cloud Console](https://console.cloud.google.com/apis/credentials) and create a project.
2. Set up the OAuth consent screen (External). While it is in testing, add your team's and teacher's Gmail addresses as test users.
3. Create an **OAuth client ID** of type **Web application**.
4. Under **Authorized redirect URIs** add `http://localhost:5173/api/auth/google/callback`.
5. Put the client ID and secret in `.env`, then restart `npm run dev`.
6. To make your own Google account an admin, add its address to `ADMIN_EMAILS`.

## Make yourself an admin

Create an account on the website, then run this with its email and sign in again:

```bash
npm run make-admin -- alice@example.com
```

## Test it

```bash
docker compose exec db createdb -U skincheck skincheck_test
```

```bash
npm test
```

The API tests **empty** the `skincheck_test` database each time. They never touch `skincheck`.

## Folder guide

```
client/src/pages        one file per page
client/src/components   shared interface parts
server/src/routes       the API: receives requests, checks permission, saves data
server/src/analysis     the rule engine: matching, compatibility, recommendations, routine
server/src/auth         Google sign-in, password hashing, sessions
server/src/seed         starter ingredients, rules and demo accounts
server/src/schema.sql   database tables
```

## More documents

- [Why PostgreSQL, Express and client–server](docs/tech-decisions.md)
- [Security baseline](docs/security.md)
- [GitHub now, AWS later](docs/deploy-github.md)
- [Deploy on AWS](docs/deploy-aws.md)
- [What changed from the wireframe](docs/changes.md)
