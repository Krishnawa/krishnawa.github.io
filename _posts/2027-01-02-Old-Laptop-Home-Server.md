---
title: How I Built My First Home Server from an Old Laptop
date: 2027-01-02 18:00:00 +0530
categories:
  - Homelab
  - Server
tags:
  - homelab
  - ubuntu
  - server
  - jellyfin
  - samba
  - pihole
  - tailscale
  - syncnest
  - immich
comments: true
mermaid: true
image:
  path: /assets/img/Homelab/cover.png
  alt: Home server running Ubuntu Server, Jellyfin, Samba, Pi-hole, Tailscale and SyncNest
---
> The screenshots come from test machines and sample files, not from my own laptop.
{: .prompt-info }

> The login names and IP addresses in this post are made-up examples. Use your own in the commands.
{: .prompt-tip }

## Story

There was an old HP laptop sitting in my cupboard. Every time I opened that cupboard it looked at me like *"I can still do something, you know."* 😅

At the same time my real problems kept growing:

- My movies and photos were spread over my PC, my phone and a couple of pen drives.
- Every time I wanted to watch something on another device, I had to copy it first.
- I wanted my files with me even when I'm not at home.

I had played with a Raspberry Pi before (SSH-ing into `pi@raspberrypi.local` is how most of us start, right?), so the idea of a little Linux box in the corner wasn't new. But a laptop is a much better deal than it sounds:

- It already has a **built-in UPS** — the battery. Power cut? The server doesn't even notice.
- It has a **screen and keyboard** for when things go wrong.
- It's **x86**, so every piece of software just works.
- And it was **free**, because I already owned it.

It's no powerhouse: it has **8 GB of RAM** and modest processing power. For what I had in mind, that is enough. So I decided: this laptop becomes my first home server. 🚀

## What I wanted from the server

| Need | What I used |
|---|---|
| An OS that runs for months without a screen | **Ubuntu Server** |
| Control it from my PC | **SSH** |
| A fixed address at home | **192.168.50.10** (router reservation) |
| Watch my movies anywhere in the house | **Jellyfin** |
| Use it like a network drive | **Samba** |
| Block ads on every device at home | **Pi-hole** (in Docker) |
| Reach it from outside home, safely | **Tailscale** |
| One app to sync, browse and watch the server's health | **SyncNest** — my own app |

```mermaid
flowchart LR
  PC["My PC<br/>Zorin OS + SyncNest"] -- "SSH / SMB / HTTP" --> S
  Phone["Phone<br/>SyncNest + Jellyfin"] -- "Tailscale" --> S
  S["Old laptop<br/>Ubuntu Server<br/>192.168.50.10"]
  S --- J["Jellyfin :8096"]
  S --- M["Samba share"]
  S --- P["Pi-hole DNS :53"]
  S --- F["/srv/media"]
```

## 1. Preparing the laptop

Before anything, I backed up everything that was still on the old laptop, because the install wipes the disk.

Then into the BIOS (the key is usually **F2** or **Del**, pressed right after power-on):

- Enabled **USB boot**.
- Turned on **"Power on after AC loss"** (if your BIOS has it) — after a long power cut, the server boots by itself.
- Set a **battery charge limit** (if available). A laptop server lives on the charger 24/7, and keeping the battery around 60–80 % saves it from swelling.

## 2. Making the Ubuntu Server USB

I downloaded the **Ubuntu Server 26.04 LTS** ISO from [ubuntu.com](https://ubuntu.com/download/server) and wrote it to a pen drive from my Zorin OS laptop. The **Disks** app does it (*Restore Disk Image…*), or from the terminal:

```bash
lsblk                         # find the USB, e.g. /dev/sdb
sudo dd if=ubuntu-*-live-server-amd64.iso of=/dev/sdX bs=4M status=progress oflag=sync
```

> `dd` doesn't ask "are you sure?". Pick the wrong `/dev/sdX` and you've wiped the wrong disk. Check twice!
{: .prompt-danger }

## 3. Installing Ubuntu Server

I booted the laptop from the USB and picked **Try or Install Ubuntu Server**. No desktop, no mouse — just a text installer. It looked scary for two minutes and then it was easy:

![Ubuntu Server boot menu](/assets/img/Homelab/boot-menu.png){: .shadow }
_The boot menu on the USB drive_

- **Network:** it picked up my network automatically and showed the IP.
- **Storage:** *Use an entire disk* with LVM.

> The installer often gives LVM only part of the disk. On the summary screen, edit `ubuntu-lv` and set it to the maximum size, or you'll wonder later where your space went.
{: .prompt-tip }

- **Profile:** server name, my username `homeuser`, and a strong password.
- **SSH:** ✅ **Install OpenSSH server**. This is the most important tick in the whole installer.
- **Featured snaps:** left everything unticked.

![Installer network screen](/assets/img/Homelab/installer-network.png){: .shadow }
_Network screen, with the address already filled in_

![Installer storage screen](/assets/img/Homelab/installer-storage.png){: .shadow }
_Storage summary: `ubuntu-lv` gets only half of this disk by default_

![Installer profile screen](/assets/img/Homelab/installer-profile.png){: .shadow }
_Server name, username and password_

![Installer SSH screen](/assets/img/Homelab/installer-ssh.png){: .shadow }
_Don't forget this tick!_

A reboot later, a black screen asked for my login. My first server was alive. 🎉

![First login on the console](/assets/img/Homelab/first-login.png){: .shadow }
_First login_

First thing, updates:

```bash
sudo apt update && sudo apt full-upgrade -y
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

## 4. Teaching a laptop to not sleep

Here's the first "laptop problem": close the lid and it goes to sleep — and the server vanishes from the network. The fix is to tell `systemd-logind` to ignore the lid:

```bash
sudo mkdir -p /etc/systemd/logind.conf.d
sudo tee /etc/systemd/logind.conf.d/lid.conf >/dev/null <<'EOF'
[Login]
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
HandleLidSwitchDocked=ignore
EOF
sudo systemctl restart systemd-logind
sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
```

Now the lid stays closed, the laptop sits on a shelf, and it keeps working. 😌

## 5. Giving it a fixed address

If the server's IP changes every few days, nothing else works. I wanted it to always be **192.168.50.10**.

The easiest way is a **DHCP reservation** in the router: find the server's MAC address with `ip link`, then in the router page bind that MAC to `192.168.50.10`.

If your router can't do that, set it in netplan on the server (`/etc/netplan/*.yaml`):

```yaml
network:
  version: 2
  ethernets:
    enp3s0:                      # your interface from `ip -br a`
      dhcp4: false
      addresses: [192.168.50.10/24]
      routes:
        - to: default
          via: 192.168.50.1      # your router
      nameservers:
        addresses: [1.1.1.1, 8.8.8.8]
```

```bash
sudo netplan try    # rolls back by itself if you lose the connection
```

> Finding the server the first time is half the fun. If you don't know its IP, `sudo arp-scan -l` or `nmap -sn 192.168.50.0/24` from your PC lists everything on the network. That's exactly how I found mine.
{: .prompt-tip }

## 6. SSH: the laptop goes on the shelf

From here on I never touched the laptop's keyboard. From my PC:

```bash
ssh homeuser@192.168.50.10
```

![SSH session from another machine](/assets/img/Homelab/ssh-from-pc.png){: .shadow }
_Logging in over SSH_

Then I set up key login, so no password typing every time:

```bash
ssh-keygen -t ed25519          # only if you don't have a key yet
ssh-copy-id homeuser@192.168.50.10
```

### My little scare 😱

I actually installed Ubuntu **twice**. The first time I created a user called `olduser`; later I reinstalled and went with `homeuser`. The next time I SSH-ed in, my terminal screamed:

```
WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!
IT IS POSSIBLE THAT SOMEONE IS DOING SOMETHING NASTY!
```

Nobody was doing anything nasty — a fresh install creates fresh SSH keys, and my PC still remembered the old one. The fix is one line:

```bash
ssh-keygen -R 192.168.50.10
```

> Only do this if you *know* the server was reinstalled. If you didn't change anything and you see this warning, stop and find out why.
{: .prompt-warning }

## 7. A home for my files

Everything I share lives in one place:

```bash
sudo mkdir -p /srv/media/{Movies,Shows,Music,Photos,Sync}
sudo chown -R homeuser:homeuser /srv/media
```

## 8. Tailscale: my server, from anywhere

I didn't want to open ports on my router and expose the server to the whole internet. **Tailscale** solves this beautifully: every device logs in to the same account and they all talk on a private network, wherever they are.

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up            # opens a login link
tailscale ip -4              # the server's 100.x.y.z address
```

Same on my PC, and the Tailscale app on my phone. Now even on mobile data, `ssh homeuser@100.x.y.z` just works. 🤯

> In the Tailscale admin console, disable **key expiry** for the server, otherwise it drops off after a few months.
{: .prompt-tip }

## 9. Jellyfin: my own Netflix

This is the part my family actually cares about. 😄

```bash
curl -fsSL https://repo.jellyfin.org/install-debuntu.sh | sudo bash
sudo usermod -aG homeuser jellyfin       # let Jellyfin read my files
sudo chmod -R g+rX /srv/media
sudo systemctl restart jellyfin
```

Then `http://192.168.50.10:8096` in the browser, create an admin user, add `/srv/media/Movies`, `/srv/media/Shows` and so on as libraries, and watch Jellyfin pull posters and descriptions for everything.

![Jellyfin first-run wizard](/assets/img/Homelab/jellyfin-wizard.png){: .shadow }
_First-run wizard_

![Jellyfin home page](/assets/img/Homelab/jellyfin-library.png){: .shadow }
_A test library with sample files_

> Name files like `Movies/Movie Name (2010)/Movie Name (2010).mkv` and `Shows/Show Name/Season 01/Show Name S01E01.mkv` and Jellyfin finds the right posters.
{: .prompt-tip }

## 10. Samba: the server as a network drive

Sometimes I just want to drag and drop files. Samba makes `/srv/media` show up like a normal drive:

```bash
sudo apt install -y samba
sudo smbpasswd -a homeuser
```

At the end of `/etc/samba/smb.conf`:

```ini
[media]
   path = /srv/media
   browseable = yes
   read only = no
   valid users = homeuser
```

```bash
testparm -s && sudo systemctl restart smbd
```

On my PC: Files → *Other Locations* → `smb://192.168.50.10/media`. On Windows: `\\192.168.50.10\media`.

![Samba share in a file manager](/assets/img/Homelab/samba-files.png){: .shadow }
_The share opened from another machine_

## 11. Pi-hole: fewer ads on every device

**Pi-hole** is a DNS server that refuses to look up known ad and tracking domains. Nothing needs to be installed on the phones or the TV, because every device on the home network uses it automatically. It's also very light: 512 MB of RAM is enough, so it fits easily next to everything else.

I run it in **Docker**, which keeps it separate from the rest of the server and easy to update.

### Install Docker

Add Docker's own repository and install it ([official guide](https://docs.docker.com/engine/install/ubuntu/)):

```bash
sudo apt update
sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

sudo tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

### Free up port 53

Pi-hole answers DNS on port 53, but Ubuntu already uses that port for its own small DNS helper. Turn the helper off:

```bash
sudo mkdir -p /etc/systemd/resolved.conf.d
printf "[Resolve]\nDNSStubListener=no\n" | sudo tee /etc/systemd/resolved.conf.d/no-stub.conf
sudo ln -sf /run/systemd/resolve/resolv.conf /etc/resolv.conf
sudo systemctl restart systemd-resolved
```

### Start Pi-hole

```bash
mkdir ~/pihole && cd ~/pihole
nano docker-compose.yml
```

Paste this, then set your own password and time zone:

```yaml
services:
  pihole:
    container_name: pihole
    image: pihole/pihole:latest
    ports:
      - "53:53/tcp"
      - "53:53/udp"
      - "80:80/tcp"
      - "443:443/tcp"
    environment:
      TZ: 'Asia/Kolkata'
      FTLCONF_webserver_api_password: 'choose-your-own-password'
      FTLCONF_dns_listeningMode: 'ALL'
    volumes:
      - './etc-pihole:/etc/pihole'
    restart: unless-stopped
```

```bash
sudo docker compose up -d
sudo docker compose ps
```

The `etc-pihole` folder holds the settings and lists, so they survive updates. To update later, read the release notes, then run `sudo docker compose pull && sudo docker compose up -d` in the same folder.

The dashboard is at `http://192.168.50.10/admin`.

![Pi-hole dashboard](/assets/img/Homelab/pihole-dashboard.png){: .shadow }
_Pi-hole dashboard on a test machine_

### Point the router to it

Do this last, once the dashboard opens. In the router, open the DHCP settings and set the **DNS server** to `192.168.50.10`. Devices pick it up the next time they connect. To check that it works, ask Pi-hole for an ad domain from the PC:

```bash
nslookup doubleclick.net 192.168.50.10     # a blocked domain answers 0.0.0.0
```

> If the server is off, devices that use only Pi-hole can't open websites. Adding a second public DNS server in the router avoids that, but some ads will then slip through. Ads that come from the same domain as the video, as on YouTube, are not blocked either way.
{: .prompt-warning }

## 12. A small firewall

Only allow what I actually use — and allow SSH **first**, so I don't lock myself out:

```bash
sudo ufw allow OpenSSH
sudo ufw allow from 192.168.50.0/24 to any port 8096 proto tcp
sudo ufw allow from 192.168.50.0/24 to any app Samba
sudo ufw allow in on tailscale0
sudo ufw enable
```

Pi-hole needs no rule here, because Docker opens the ports of its containers by itself and `ufw` doesn't filter them. Nothing is exposed to the internet as long as you don't forward those ports in the router.

## 13. SyncNest: the app I built for my server

At this point everything worked, but managing it meant a terminal for health checks, a file manager for files, and manual copying for backups. I wanted **one app** for all of it. So I made one. 🛠️

**SyncNest** syncs folders to my home server, lets me manage its files, and shows the server's health live — on my Linux PC and on Android. It talks to the server over plain **SSH**, so the server needs nothing extra beyond what we already set up.

It's written in Kotlin with Compose, and the code is on GitHub: [Krishnawa/SyncNext](https://github.com/Krishnawa/SyncNext).

Download the package from the [releases page](https://github.com/Krishnawa/SyncNext/releases), then install it on the PC:

```bash
sudo apt install ./SyncNest-*-linux-amd64.deb
```

(There's also an `.rpm`, a portable `.tar.gz`, and an Android `.apk`.)

Then I connected it:

| Setting | Value |
|---|---|
| Host | `192.168.50.10` |
| Tailscale host | `100.x.y.z` (for when I'm away) |
| Port | `22` |
| Username | `homeuser` |
| Files start in | `/srv/media` |
| Health refresh | every 5 s |

On the first connect SyncNest shows the server's fingerprint. I compared it with the server (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`) before trusting it — SyncNest remembers it and will warn me if it ever changes.

![SyncNest home screen](/assets/img/Homelab/syncnest-home.jpg){: .shadow }
_SyncNest connected to a test server_

![SyncNest server health](/assets/img/Homelab/syncnest-health.jpg){: .shadow }
_Server health, live_

![SyncNest file manager](/assets/img/Homelab/syncnest-files.jpg){: .shadow }
_Browsing files on the server_

![SyncNest on Android](/assets/img/Homelab/syncnest-android.jpg){: width="300" .shadow }
_SyncNest on Android_

## The result

An old laptop that was collecting dust is now the quiet center of my home network:

- 🎬 Movies and shows on every screen with **Jellyfin**
- 📁 A network drive with **Samba**
- 🛡️ Fewer ads on every device with **Pi-hole**
- 🌍 All of it from anywhere with **Tailscale**
- 📊 Sync, files and health in one place with **SyncNest**

A quick health check from my PC:

```bash
ssh homeuser@192.168.50.10 'systemctl is-active ssh jellyfin smbd docker tailscaled; df -h /srv/media; uptime'
```

## What I learned

- **A laptop is a great first server.** Built-in UPS, built-in screen, zero cost.
- **Tick "Install OpenSSH server".** It saves you from walking to the laptop ever again.
- **Fix the IP early.** Everything depends on it.
- **That scary SSH warning after a reinstall is normal** — but only then.
- **Tailscale beats port forwarding** for a home setup.

## What about photos? Immich

The obvious next app is [**Immich**](https://immich.app/), a self-hosted photo library that works a lot like Google Photos: automatic phone backup, albums, face and object search, and share links.

**I'm not installing it for now.** My server has only 8 GB of RAM and not much processing power. Immich asks for at least 6 GB of RAM and recommends 8 GB, and mine already runs Jellyfin and the rest. Maybe later, with more memory.

If your server has room, here is how to set it up. I haven't run these steps on my own server. They follow the official [Immich](https://docs.immich.app/install/docker-compose) and [Docker](https://docs.docker.com/engine/install/ubuntu/) guides, so check those if something looks different.

| | Minimum | Recommended |
|---|---|---|
| RAM | 6 GB (4 GB with machine learning off) | 8 GB |
| CPU | 2 cores | 4 cores |
| Database | Local disk, never a network share | SSD |

### Step 1: Install Docker

Immich runs in Docker containers. If you set up Pi-hole as in step 11, Docker is already there. If not, install it with the commands from that step.

### Step 2: Download Immich's files

```bash
mkdir ~/immich-app && cd ~/immich-app
wget -O docker-compose.yml https://github.com/immich-app/immich/releases/latest/download/docker-compose.yml
wget -O .env https://github.com/immich-app/immich/releases/latest/download/example.env
sudo mkdir -p /srv/immich
```

### Step 3: Edit the settings

Open the file with `nano .env` and change these lines. Leave the rest as it is.

```ini
UPLOAD_LOCATION=/srv/immich
TZ=Asia/Kolkata
DB_PASSWORD=ChangeThisToLettersAndNumbers
```

- `UPLOAD_LOCATION` is where your photos are stored, so pick a disk with enough space.
- Remove the `#` in front of `TZ` and set your own time zone.
- Use only letters and numbers in `DB_PASSWORD`.

### Step 4: Start it

```bash
sudo docker compose up -d
sudo docker compose ps
```

The first start downloads a few large images, so give it some time. Then open `http://192.168.50.10:2283`, click **Getting Started** and create your account. The first account becomes the admin.

### Step 5: Back up your phone

Install the Immich app on your phone, enter `http://192.168.50.10:2283` as the server address and log in. Tap the cloud icon, choose the albums and press **Enable Backup**. Away from home, use the server's Tailscale address instead.

### Step 6: Share a photo

Select a photo, press the share icon and create a link. You can add a password and an expiry date. The link only opens for people who can reach your server, so a friend outside your network can't open it until you make Immich reachable, for example through a reverse proxy with HTTPS.

> Never forward port 2283 straight to the internet. Use Tailscale or a reverse proxy with HTTPS. Also note that Docker publishes its ports past `ufw`, so the firewall rules above don't block Immich on your home network.
{: .prompt-danger }

### If memory is tight

Face and object recognition is the heavy part. You can turn it off under **Administration → Settings → Machine Learning Settings**. To stop it from using any memory at all, also comment out the whole `immich-machine-learning` section in `docker-compose.yml` and run `sudo docker compose up -d --remove-orphans`. You lose smart search and face grouping, but backup, albums and sharing still work.

### Updating and backups

Read the release notes before each update, then:

```bash
cd ~/immich-app
sudo docker compose pull && sudo docker compose up -d
```

Immich saves a copy of its database every night in `UPLOAD_LOCATION/backups`, but that copy has no photos in it. Back up the whole `/srv/immich` folder to another disk.

If you have an old laptop lying around, give it a second life. Mine went from cupboard to the most-used computer in the house. 😄
