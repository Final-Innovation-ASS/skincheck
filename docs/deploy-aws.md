# Deploy on AWS

> **Important:** Google sign-in does not work on a plain `http://` website or an IP address. Google accepts only `https://` addresses, except `localhost` ([Google's rules](https://support.google.com/cloud/answer/15549257)).
>
> The solution below keeps your app on HTTP inside AWS and puts **CloudFront** in front. CloudFront gives you a free `https://….cloudfront.net` address, so you do not need to buy a domain.

```
Browser --HTTPS--> CloudFront --HTTP--> EC2 (Express + PostgreSQL in Docker)
```

These steps have not been run on a real AWS account yet, so try them a few days before you present. AWS may charge for these services; check your free credits first.

## 1. Create the server

1. At the top right, choose your Region. Free plan accounts may be limited to one Region (ours is **Asia Pacific (Mumbai)**, `ap-south-1`), so keep the one you are given. Then open EC2 and choose **Launch instance**.
2. Name: `skincheck`. Image: **Ubuntu Server 24.04 LTS, 64-bit (x86)**. Size: **t3.small**, marked *Free tier eligible*.
3. Key pair: create a new one and keep the downloaded file private. Never put it on GitHub.
4. Network settings: allow **SSH** from *My IP* and **HTTP** from the internet. Do not open 5432.
5. Storage: **16 GiB gp3**.
6. Advanced details, **User data** (the last box): paste this. The server then installs SkinCheck by itself.

```bash
#!/bin/bash
curl -fsSL https://raw.githubusercontent.com/Final-Innovation-ASS/skincheck/main/scripts/aws-setup.sh | bash
```

7. Launch it. Then under **Elastic IPs**, allocate an address and associate it with this server, so the address stays the same after a restart.

Wait about 10 minutes and open `http://YOUR-ELASTIC-IP`. The website should appear. If it does not, connect to the server and read the log:

```bash
sudo tail -n 40 /var/log/cloud-init-output.log
```

## 2. Connect to the server

In EC2 select the server, then **Connect**, **EC2 Instance Connect**, user name `ubuntu`. A terminal opens in the browser.

If it cannot connect, edit the SSH (22) rule in the security group: set the source to the prefix list `com.amazonaws.ap-south-1.ec2-instance-connect` (`ap-south-1` is Mumbai).

## 3. Add HTTPS with CloudFront

Create a CloudFront distribution. If you are asked for a plan, choose **Pay as you go**.

| Setting | Value |
|---|---|
| Origin domain | The EC2 **Public IPv4 DNS** name (`ec2-….amazonaws.com`), not the IP. Copy it after step 1.7, because the Elastic IP changes it |
| Origin protocol | HTTP only |
| Viewer protocol policy | Redirect HTTP to HTTPS |
| Allowed methods | GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE |
| Cache policy | **CachingDisabled** |
| Origin request policy | **AllViewerExceptHostHeader** |

The last two matter: with caching on, one user could receive another user's page.

## 4. Turn on Google sign-in

1. In the [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create a project, set up the consent screen (**External**) and create an **OAuth client ID** of type **Web application**.
2. Add this authorized redirect URI: `https://YOUR-ID.cloudfront.net/api/auth/google/callback`
3. On the server, run this and answer the questions. The secret stays hidden while you paste it.

```bash
sudo /opt/skincheck/scripts/aws-connect.sh
```

4. In Google, open **Branding** and fill in the home page (`https://YOUR-ID.cloudfront.net`) and privacy policy (`https://YOUR-ID.cloudfront.net/privacy`). Then open **Audience** and choose **Publish app**, so that everyone can sign in and not only test users.
5. In the security group, change the HTTP (80) source from *anywhere* to the prefix list `com.amazonaws.global.cloudfront.origin-facing`. Now visitors can only enter through HTTPS.

From now on use only the CloudFront address. Sign-in does not work through the plain IP, because the session cookie is HTTPS-only.

## Update the website

After new code is on GitHub, run this on the server. It keeps your accounts and settings.

```bash
sudo /opt/skincheck/scripts/aws-setup.sh
```

## Plain HTTP

This is possible, and it is enough while Google sign-in is on hold. Do step 1 only. Everything works except Google sign-in.

Passwords are **not encrypted on the way** over HTTP, so use only made-up accounts. You can add steps 3 and 4 later without changing the code.

## Create your own admin account

On a public website the demo admin can only change demo accounts. To manage everything, create a normal account on the website, then run this on the server (`cd /opt/skincheck` first) with its email:

```bash
sudo docker compose exec app node server/src/make-admin.js alice@example.com
```

Sign in again and you will see the admin dashboard.

## The demo bar

The "Demo: view as" bar is on after a new installation, and every visitor sees it. Turn it off for real visitors. This also closes the demo accounts. Use `on` to bring it back.

```bash
sudo /opt/skincheck/scripts/aws-demo.sh off
```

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
