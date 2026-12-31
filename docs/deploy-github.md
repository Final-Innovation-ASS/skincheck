# GitHub now, AWS later

GitHub and AWS do different jobs, so you can use both.

| | GitHub | AWS (EC2) |
|---|---|---|
| Stores the code | Yes | Gets a copy from GitHub |
| Runs the preview | Yes, with GitHub Pages | Not needed |
| Runs the real website (Express + PostgreSQL) | **No.** GitHub Pages only serves HTML, CSS and JavaScript files | **Yes** |

Moving to AWS later needs no code changes. The server downloads the same code, and only the `.env` file on the server is different.

## 1. Put the code on GitHub

Create an empty repository on GitHub, then run these in the project folder:

```bash
git init -b main
```

```bash
git add .
```

```bash
git status
```

Check the list: `.env` must **not** be in it. Then:

```bash
git commit -m "SkinCheck"
```

```bash
git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
```

```bash
git push -u origin main
```

## 2. Show the website on GitHub Pages

1. On a free GitHub plan the repository must be public.
2. Open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

The website opens at <https://final-innovation-ass.github.io/ASS-project/>. The `index.html` in the top folder sends visitors to the `preview` folder.

After changing the code, run `npm run build:preview` and push. GitHub updates the page by itself in a minute or two.

The page is public. Accounts made there stay in each visitor's own browser, so the admin page does not show other people's accounts. Your teacher's requirements (database, server, hashing) are only in the real website.

## 3. Later: the real website on AWS

Follow [Deploy on AWS](deploy-aws.md).
