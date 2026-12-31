# Deploy on AWS

> **Important:** Google sign-in does not work on a plain `http://` website or an IP address. Google accepts only `https://` addresses, except `localhost` ([Google's rules](https://support.google.com/cloud/answer/15549257)).
>
> The solution below keeps your app on HTTP inside AWS and puts **CloudFront** in front. CloudFront gives you a free `https://….cloudfront.net` address, so you do not need to buy a domain.

```
Browser --HTTPS--> CloudFront --HTTP--> EC2 (Express + PostgreSQL in Docker)
```

These steps have not been run on a real AWS account yet, so try them a few days before you present. AWS may charge for these services; check your free credits first.

## 1. Create the server

1. In EC2, launch **Ubuntu 24.04**, size **t3.small** (building on t3.micro can run out of memory).
2. In the security group allow **SSH (22)** from *My IP* and **HTTP (80)** from anywhere for now. Do not open 5432.
3. Give the server an **Elastic IP**, so its address stays the same after a restart.

## 2. Install and start

Connect with SSH, then:

```bash
curl -fsSL https://get.docker.com | sudo sh
```

```bash
git clone https://github.com/YOUR-NAME/YOUR-REPO.git skincheck && cd skincheck
```

For a private repository, GitHub asks for your username and a [personal access token](https://github.com/settings/tokens) instead of your password.

```bash
cp .env.example .env && chmod 600 .env && nano .env
```

In `.env`, set a new `POSTGRES_PASSWORD` (letters and numbers). You will set `PUBLIC_URL` in step 4. Then start:

```bash
sudo docker compose up -d --build
```

Open `http://YOUR-ELASTIC-IP`. The website should appear.

## 3. Add HTTPS with CloudFront

Create a CloudFront distribution:

| Setting | Value |
|---|---|
| Origin domain | The EC2 **Public IPv4 DNS** name (`ec2-….amazonaws.com`), not the IP |
| Origin protocol | HTTP only |
| Viewer protocol policy | Redirect HTTP to HTTPS |
| Allowed methods | GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE |
| Cache policy | **CachingDisabled** |
| Origin request policy | **AllViewerExceptHostHeader** |

The last two matter: with caching on, one user could receive another user's page.

## 4. Connect everything

1. In `.env` on the server set `PUBLIC_URL=https://YOUR-ID.cloudfront.net` and `TRUST_PROXY=1`.
2. In the Google Cloud Console add this redirect URI: `https://YOUR-ID.cloudfront.net/api/auth/google/callback`
3. Put `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `ADMIN_EMAILS` in `.env`.
4. Restart:

```bash
sudo docker compose up -d --build
```

5. In the security group, change the HTTP (80) source from *anywhere* to the managed prefix list `com.amazonaws.global.cloudfront.origin-facing`. Now visitors can only enter through HTTPS.

From now on use only the CloudFront address. Sign-in does not work through the plain IP, because the session cookie is HTTPS-only.

## Plain HTTP

This is possible, and it is enough while Google sign-in is on hold. Do steps 1 and 2 only, set `PUBLIC_URL=http://YOUR-ELASTIC-IP` in `.env`, and start the website again. Everything works except Google sign-in.

Passwords are **not encrypted on the way** over HTTP, so use only made-up accounts. You can add steps 3 and 4 later without changing the code.

## Create your own admin account

On a public website the demo admin can only change demo accounts. To manage everything, create a normal account on the website, then run this on the server with its email:

```bash
sudo docker compose exec app node server/src/make-admin.js alice@example.com
```

Sign in again and you will see the admin dashboard.

## After your presentation

Set `DEMO_MODE=false` in `.env` and start again. This removes the role switcher. Create your own admin account first.

## Optional: Amazon RDS

RDS adds automatic backups and keeps the database separate from the server.

1. Create a PostgreSQL 16 database in the same VPC, with **no public access**. Allow port 5432 only from the EC2 security group.
2. Set `DATABASE_URL=postgres://USER:PASSWORD@ENDPOINT:5432/DBNAME` and `DATABASE_SSL=true` in `.env`.
3. Download Amazon's certificate and run only the app:

```bash
curl -o rds.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
```

```bash
sudo docker compose down && sudo docker build -t skincheck . && sudo docker run -d --name skincheck --restart unless-stopped -p 80:3000 --env-file .env -e PORT=3000 -e NODE_EXTRA_CA_CERTS=/rds.pem -v "$PWD/rds.pem:/rds.pem:ro" skincheck
```

## Useful commands

```bash
sudo docker compose logs -f app
```

```bash
sudo docker compose exec db pg_dump -U skincheck skincheck > backup.sql
```
