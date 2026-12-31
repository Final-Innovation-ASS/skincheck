# Technology decisions

## 1. Database: why PostgreSQL?

**Short answer:** Our data is connected: users own products, products contain ingredients, and ingredients belong to rules. A relational database keeps those links correct. PostgreSQL also stores lists and JSON well, is free, and runs on AWS RDS.

| DBMS | Pros | Cons | For SkinCheck |
|---|---|---|---|
| **PostgreSQL** (chosen) | Strong foreign keys, checks and transactions. Has arrays and indexed JSONB. Free and open source. Available on AWS RDS. | More to learn and configure than SQLite. Each connection uses a server process, so big sites need connection pooling. | Fits both our connected data and our saved JSON reports |
| MySQL | Very popular, easy to host, fast for simple reads. Also on RDS. | No native array type. JSON support is less flexible. | Would work, but needs extra tables for simple lists |
| MongoDB | Flexible documents, quick to start, scales across servers. | Links between collections are mostly the app's job. Joins (`$lookup`) are less natural. | Our main work is joining users, products and ingredients |
| SQLite | No server, one file, zero setup. | One writer at a time. Hard to share between several servers. | Good for a prototype, weaker for a public site |
| Firebase Firestore | Real-time, managed, built-in sign-in. | Limited joins, priced per read, tied to Google. | We need joins and deploy to AWS |

**Where our code uses these strengths**

| Feature | Where |
|---|---|
| Foreign keys with `ON DELETE CASCADE` | Deleting an account removes all of that person's data |
| `CHECK` rules | The database itself refuses an invalid role or skin type |
| Transactions and row locks | Two fast clicks cannot pass the free product limit |
| Arrays | Skin concerns, irritants, weekdays |
| JSONB | Each report is saved exactly as it was that day |

## 2. Backend: why Node.js + Express.js?

**Short answer:** The client and server both use JavaScript, so the team works in one language. Our server mostly waits for the database and Google, which Node.js handles well. Express is small, so we can explain every part.

| Backend | Pros | Cons | For SkinCheck |
|---|---|---|---|
| **Node.js + Express** (chosen) | One language everywhere. Good at many waiting requests. Huge package library. Small and easy to learn. | Heavy calculations block other requests. Few built-in rules, so we choose our own structure and security. | Our rule checks are light, and we added the security parts ourselves |
| Python + Django | Admin page, sign-in and ORM included. Strong for AI. | Second language. Larger framework to learn. | We do not use AI |
| Python + FastAPI | Fast, automatic API documents. | Second language. Sign-in must be added. | Good option, but no clear benefit here |
| Java + Spring Boot | Very robust, common in large companies. | A lot of setup, more memory. | Too heavy for a short project |
| PHP + Laravel | Many features built in, cheap hosting. | Second language next to React. | Would work, but splits the team's skills |

## 3. Client side and server side

| Feature | Client side (browser) | Server side (Express) |
|---|---|---|
| Account | Sign-in page | Checks Google or the password hash, creates the session |
| Skin profile | Shows the questions | Validates and saves the answers |
| Products | Shows the form | Matches each ingredient name, saves, checks plan limits |
| Compatibility | Shows chosen products and the report | Finds overlaps and applies the rules |
| Recommendations | Shows the guide | Chooses ingredients and removes irritants |
| Routine | Shows and edits steps | Saves the steps and checks for conflicts |
| Permissions | Hides buttons | **Decides.** Hiding a button is not security |

**Example: checking 3 products**

1. The browser sends the three product IDs to `POST /api/analyses`.
2. Express checks the session, the plan limit and that this user owns the products.
3. PostgreSQL returns the products, ingredients, rules and skin profile.
4. The rule engine finds salicylic acid in all three.
5. The report is saved and sent back as JSON, and React displays it.

## 4. Why rules and not AI?

Rules are easy to explain, give the same answer every time and link to a source. They need no training data. The limit is that they only know what we write down, so unknown ingredients are reported instead of guessed.
