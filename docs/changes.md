# What changed from the wireframe and overview

Use this list to check each decision. All of them can be changed back.

## Version 5

| Change | Why | How to check |
|---|---|---|
| New Privacy policy page (`/privacy`), linked at the bottom of every page | Google needs one before everyone can use Google sign-in | Open the link at the bottom |
| The bottom link is now "Safety & sources" and "Privacy policy" | One page became two | Same place |
| New command `scripts/aws-demo.sh off` (or `on`) | Normal visitors should not see the demo bar | Run it on the server, then refresh the website |
| New scripts `aws-setup.sh` and `aws-connect.sh` | Install the website and save the Google keys without editing files | See `docs/deploy-aws.md` |

## Version 4

### You asked for

| Request | What changed | How to check |
|---|---|---|
| Colours in the weekly plan | Each product has its own colour and its own row. Boxes for A and B days also have a dark outline and a letter | Switch to Premium, open My Routine |
| Admin sign-in history | A new tab shows who signed in, when they left and how it ended | Switch to Admin > Admin sign-ins |

### I also changed

| Change | Why |
|---|---|
| Product names are written once, on the left of the calendar | Less to read than 7 times per row |
| On a public website the demo admin cannot change ingredients or rules | Any visitor could have changed everyone's safety results |
| New command: `npm run make-admin -- email` | Without Google there was no way to have a real admin |
| Becoming an admin, or no longer being one, signs that person out | The new role starts with a fresh, recorded sign-in |
| 2,000 requests a minute per internet address instead of 300 | A classroom on one Wi-Fi shares an address. The limit for wrong passwords is unchanged |
| Fixed: My Routine was too wide on phones | A calendar bug |
| New guide `docs/deploy-github.md`, and an `index.html` in the top folder | GitHub Pages opens the website instead of the README |

## Version 3

### You asked for

| Request | What changed | How to check |
|---|---|---|
| Checker and adding a product together | The Checker page starts with two choices: "Add a new product" and "Analyze compatibility" | Open Checker |
| Working sign-in | You can create an account, sign out and sign in again with any email. No email is sent. This works in the preview too | Sign in > Create account |
| Sign in and create account work the same | One page with two tabs. Every guest button leads there. New users continue to the skin profile | Click Sign in as a guest |
| New accounts on the admin page | "User accounts" is now the first admin tab, with the newest account on top | Create an account, then switch to Admin |
| Ingredient tab | It is now "My Products" and opens your products. "Add product" opens the Checker page. "Check & add" is gone | Open My Products |
| More pictures, less text | Pictures for skin types, concerns, product types, reactions, advice and what each ingredient does | Open any page |

### I also changed

| Change | Why |
|---|---|
| The ingredient library stays, as the second tab | Your client/server document lists searching the ingredient database as a feature |
| Tap an ingredient in a result to read about it | The description no longer fills the table |
| Shorter texts on most pages, and warnings after the first one are folded | Less to read. Every warning title stays visible |
| Google button is hidden until Google is set up | It could not be used |
| Demo accounts have a "Demo" label on the admin page | To tell them from accounts people created |
| On a public website, the demo admin sees part of each email and cannot change real accounts | Anyone can click "Admin" in demo mode. On your own computer it can manage everyone |

## Version 2

### You asked for

| Request | What changed | How to check |
|---|---|---|
| Easier to understand | See "I also changed" below | |
| Admin sees only the admin page | The top bar has only "Admin dashboard" and "Sign out". Other pages send admins back, and the server refuses their skincare requests | Switch to Admin |
| Session expiration | 30 minutes without activity, or 24 hours in total, then back to sign-in | Click "Test session expiry" and wait 20 seconds |
| My Profile opens the guide | My Profile shows the guide. "Edit skin profile" is a button there | Click My Profile |
| Skin profile comes first | New users go to the profile form, and other pages open after it is saved | Create an account |
| Premium at the top | A yellow button for guests and Free users. Premium users see a badge | Look at the top bar |

### I also changed

| Page | Before | Now |
|---|---|---|
| Guest homepage | A fixed picture | Tap products and see the result change (a fixed example) |
| User homepage | Several boxes with equal weight | One next step, with four steps to follow |
| Checker result | A list of findings | One clear sentence, then what to do, where it is, and why |
| Ingredient result | Every ingredient | Important ones first. Everyday ones are behind a button |
| Premium page | Plan table first | Button and three benefits first, table second |
| Account page | | Shows when this session started and when it ends |
| Session length | 7 days | 24 hours at most |

## Design

| Wireframe | Website | Why |
|---|---|---|
| "Skincare Compatibility Assistant" | "SkinCheck" with a new logo | Your project name |
| White text on the rose button | Dark text on the rose button | White on `#D9A6A0` is hard to read. Your design system page also uses dark text |
| Pale pink page background | White page, blush for main sections | You suggested white |
| Dashed boxes, striped placeholders | Solid cream borders, a drawing for each product type | Dashed boxes look unfinished |
| Heading 1 is 32px everywhere | Up to 46px on the guest homepage only | The first screen needs more impact |
| Six palette colours | The same six, plus darker versions for text | Text needs enough contrast |

## Features changed

| Before | Now | Why |
|---|---|---|
| Ingredient note "Safe" | "No known concern" | Your overview says not to claim more than the data shows |
| 4 skin concerns | 6 concerns | The overview lists 6 |
| "Alt. nights" | A days (Mon, Wed, Fri) and B days (Tue, Thu, Sat) | The website can check that two products never meet |
| One "Analyze & Add" button | Also "Check without saving" | Check a product before buying it |
| Same homepage for everyone | Guests see an introduction, users see a dashboard | Guests have no data to show |
| Skincare Expert role (overview) | Not built | It is not in your use case diagram. Admins manage rules instead |
| 30-50 ingredients | 63 | More real labels are recognised |

## Features added

- **Email sign-in** next to Google. Your use case diagram has "Register, log in", and it shows password hashing.
- **Skin diary** for reported irritation (overview, feature 5).
- **Premium:** ingredient-by-product table, weekly calendar, exact weekdays, routine builder.
- **Admin:** list of names users typed that we do not recognise, and a switch for each rule.
- **"Source checked" mark** on every ingredient.
- **Delete my account**, a privacy page and a mobile layout.
- **Reset demo data** button for a clean start before presenting.

## Limits I chose (please confirm)

| | Free | Premium |
|---|---|---|
| Saved products | 5 | 50 |
| Products per comparison | 3 | 10 |
| Report history | Latest 5 | Latest 200 |
| Skin diary | Last 30 days | Everything |

Change them in `server/src/plans.js`. Every safety warning is free, as your overview requires.

## Your team needs to check

- **Ingredient facts.** The descriptions are a starting draft and were not compared one by one with CosIng. Every entry is marked "To check" in the Admin page. Compare each with its source, then tick it.
- **Rules.** The eight rules each link to a source that was found by searching. Read each source yourselves before presenting. Popular claims without a source we could find, such as vitamin C with benzoyl peroxide, were left out.
