---
title: How I Built My First Home Server from an Old Laptop
date: 2026-12-18 09:00:00 +530
categories:
  - Homelab
  - Server
tags:
  - homelab
  - ubuntu
  - server
  - jellyfin
  - samba
  - tailscale
  - syncnest
comments: true
mermaid: true
image:
  path: /assets/img/Homelab/cover.svg
  lqip: /assets/img/Homelab/cover.svg
  alt: My old laptop running as a home server
---
> Photos in this post are placeholders for now. Every one of them is listed at the end.
{: .prompt-info }

> The login names and IP addresses in this post are made-up examples. Use your own in the commands.
{: .prompt-tip }

## Story

There was an old laptop sitting in my cupboard. `<PLACEHOLDER: laptop model, how old it is, why it got retired — slow, broken screen, battery?>`. Every time I opened that cupboard it looked at me like *"I can still do something, you know."* 😅

![The old laptop](/assets/img/Homelab/old-laptop.svg){: lqip="/assets/img/Homelab/old-laptop.svg" }
_The old laptop, the day I pulled it out_

At the same time my real problems kept growing:

- My movies and photos were spread over my PC, my phone and a couple of pen drives.
- Every time I wanted to watch something on another device, I had to copy it first.
- I wanted my files with me even when I'm not at home.

I had played with a Raspberry Pi before (SSH-ing into `pi@raspberrypi.local` is how most of us start, right?), so the idea of a little Linux box in the corner wasn't new. But a laptop is a much better deal than it sounds:

- It already has a **built-in UPS** — the battery. Power cut? The server doesn't even notice.
- It has a **screen and keyboard** for when things go wrong.
- It's **x86**, so every piece of software just works.
- And it was **free**, because I already owned it.

So I decided: this laptop becomes my first home server. 🚀

## What I wanted from the server

| Need | What I used |
|---|---|
| An OS that runs for months without a screen | **Ubuntu Server** |
| Control it from my PC | **SSH** |
| A fixed address at home | **192.168.50.10** (router reservation) |
| Watch my movies anywhere in the house | **Jellyfin** |
| Use it like a network drive | **Samba** |
| Reach it from outside home, safely | **Tailscale** |
| One app to sync, browse and watch the server's health | **SyncNest** — my own app |

```mermaid
flowchart LR
  PC["My PC<br/>Zorin OS + SyncNest"] -- "SSH / SMB / HTTP" --> S
  Phone["Phone<br/>SyncNest + Jellyfin"] -- "Tailscale" --> S
  S["Old laptop<br/>Ubuntu Server<br/>192.168.50.10"]
  S --- J["Jellyfin :8096"]
  S --- M["Samba share"]
  S --- F["/srv/media"]
```

## 1. Preparing the laptop

Before anything, I backed up everything that was still on the old laptop, because the install wipes the disk.

Then into the BIOS (`<PLACEHOLDER: key for your laptop, F2/Del>`):

- Enabled **USB boot**.
- Turned on **"Power on after AC loss"** (if your BIOS has it) — after a long power cut, the server boots by itself.
- Set a **battery charge limit** (if available). A laptop server lives on the charger 24/7, and keeping the battery around 60–80 % saves it from swelling.

## 2. Making the Ubuntu Server USB

I downloaded the **Ubuntu Server LTS** ISO from [ubuntu.com](https://ubuntu.com/download/server) and wrote it to a pen drive from my Zorin OS laptop. The **Disks** app does it (*Restore Disk Image…*), or from the terminal:

```bash
lsblk                         # find the USB, e.g. /dev/sdb
sudo dd if=ubuntu-*-live-server-amd64.iso of=/dev/sdX bs=4M status=progress oflag=sync
```

> `dd` doesn't ask "are you sure?". Pick the wrong `/dev/sdX` and you've wiped the wrong disk. Check twice!
{: .prompt-danger }

![Flashing the USB](/assets/img/Homelab/flash-usb.svg){: lqip="/assets/img/Homelab/flash-usb.svg" }
_Writing Ubuntu Server to the pen drive_

## 3. Installing Ubuntu Server

I booted the laptop from the USB and picked **Try or Install Ubuntu Server**. No desktop, no mouse — just a blue-and-orange text installer. It looked scary for two minutes and then it was easy:

- **Network:** it picked up my network automatically and showed the IP.
- **Storage:** *Use an entire disk* with LVM.

> The installer often gives LVM only part of the disk. On the summary screen, edit `ubuntu-lv` and set it to the maximum size, or you'll wonder later where your space went.
{: .prompt-tip }

- **Profile:** server name, my username `homeuser`, and a strong password.
- **SSH:** ✅ **Install OpenSSH server**. This is the most important tick in the whole installer.
- **Featured snaps:** left everything unticked.

![Installer network](/assets/img/Homelab/installer-network.svg){: lqip="/assets/img/Homelab/installer-network.svg" }
_Network screen_

![Installer storage](/assets/img/Homelab/installer-storage.svg){: lqip="/assets/img/Homelab/installer-storage.svg" }
_Storage layout_

![Installer SSH](/assets/img/Homelab/installer-ssh.svg){: lqip="/assets/img/Homelab/installer-ssh.svg" }
_Don't forget this tick!_

A reboot later, a black screen asked for my login. My first server was alive. 🎉

![First login](/assets/img/Homelab/first-login.svg){: lqip="/assets/img/Homelab/first-login.svg" }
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

![Router reservation](/assets/img/Homelab/router-reservation.svg){: lqip="/assets/img/Homelab/router-reservation.svg" }
_DHCP reservation in the router_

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

![SSH from my PC](/assets/img/Homelab/ssh-from-pc.svg){: lqip="/assets/img/Homelab/ssh-from-pc.svg" }
_First SSH login from my PC_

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

`<PLACEHOLDER: did you add a second disk / USB drive? If yes, describe it here.>`

## 8. Tailscale: my server, from anywhere

I didn't want to open ports on my router and expose the server to the whole internet. **Tailscale** solves this beautifully: every device logs in to the same account and they all talk on a private network, wherever they are.

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up            # opens a login link
tailscale ip -4              # the server's 100.x.y.z address
```

Same on my PC, and the Tailscale app on my phone. Now even on mobile data, `ssh homeuser@100.x.y.z` just works. 🤯

![Tailscale admin](/assets/img/Homelab/tailscale-admin.svg){: lqip="/assets/img/Homelab/tailscale-admin.svg" }
_All my devices in one tailnet_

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

![Jellyfin wizard](/assets/img/Homelab/jellyfin-wizard.svg){: lqip="/assets/img/Homelab/jellyfin-wizard.svg" }
_First-run wizard_

![Jellyfin library](/assets/img/Homelab/jellyfin-library.svg){: lqip="/assets/img/Homelab/jellyfin-library.svg" }
_My library_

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

![Samba in Files](/assets/img/Homelab/samba-files.svg){: lqip="/assets/img/Homelab/samba-files.svg" }
_The server as a network drive_

## 11. A small firewall

Only allow what I actually use — and allow SSH **first**, so I don't lock myself out:

```bash
sudo ufw allow OpenSSH
sudo ufw allow from 192.168.50.0/24 to any port 8096 proto tcp
sudo ufw allow from 192.168.50.0/24 to any app Samba
sudo ufw allow in on tailscale0
sudo ufw enable
```

## 12. SyncNest: the app I built for my server

At this point everything worked, but managing it meant a terminal for health checks, a file manager for files, and manual copying for backups. I wanted **one app** for all of it. So I made one. 🛠️

**SyncNest** syncs folders to my home server, lets me manage its files, and shows the server's health live — on my Linux PC and on Android. It talks to the server over plain **SSH**, so the server needs nothing extra beyond what we already set up.

`<PLACEHOLDER: why you built it, what you built it with, link to the repo/releases>`

Installing on my PC:

```bash
sudo apt install ./SyncNest-2.3.0-linux-amd64.deb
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

![SyncNest connect](/assets/img/Homelab/syncnest-connect.svg){: lqip="/assets/img/Homelab/syncnest-connect.svg" }
_Connecting SyncNest to the server_

![SyncNest health](/assets/img/Homelab/syncnest-health.svg){: lqip="/assets/img/Homelab/syncnest-health.svg" }
_Server health, live_

![SyncNest files](/assets/img/Homelab/syncnest-files.svg){: lqip="/assets/img/Homelab/syncnest-files.svg" }
_Browsing /srv/media_

![SyncNest Android](/assets/img/Homelab/syncnest-android.svg){: lqip="/assets/img/Homelab/syncnest-android.svg" }
_SyncNest on my phone_

## The result

An old laptop that was collecting dust is now the quiet center of my home network:

- 🎬 Movies and shows on every screen with **Jellyfin**
- 📁 A network drive with **Samba**
- 🌍 All of it from anywhere with **Tailscale**
- 📊 Sync, files and health in one place with **SyncNest**

![Final setup](/assets/img/Homelab/final-setup.svg){: lqip="/assets/img/Homelab/final-setup.svg" }
_The finished setup_

A quick health check from my PC:

```bash
ssh homeuser@192.168.50.10 'systemctl is-active ssh jellyfin smbd tailscaled; df -h /srv/media; uptime'
```

## What I learned

- **A laptop is a great first server.** Built-in UPS, built-in screen, zero cost.
- **Tick "Install OpenSSH server".** It saves you from walking to the laptop ever again.
- **Fix the IP early.** Everything depends on it.
- **That scary SSH warning after a reinstall is normal** — but only then.
- **Tailscale beats port forwarding** for a home setup.

## What's next

`<PLACEHOLDER: backups, more storage, Docker, Immich for photos, ...?>`

If you have an old laptop lying around, give it a second life. Mine went from cupboard to the most-used computer in the house. 😄

---

### Photo checklist (remove before publishing)

| Placeholder | What to shoot |
|---|---|
| `cover` | The laptop on its shelf, lid closed |
| `old-laptop` | The laptop as you found it |
| `flash-usb` | Disks app / terminal flashing the USB |
| `installer-network`, `installer-storage`, `installer-ssh` | Phone photos of the installer screens |
| `first-login` | Console after first login |
| `router-reservation` | Router DHCP reservation page (hide MACs) |
| `ssh-from-pc` | Terminal with the SSH login |
| `tailscale-admin` | Tailscale machine list (hide emails) |
| `jellyfin-wizard`, `jellyfin-library` | Jellyfin screens |
| `samba-files` | Files app with the share open |
| `syncnest-connect`, `syncnest-health`, `syncnest-files`, `syncnest-android` | SyncNest screenshots |
| `final-setup` | Everything together |

Drop the photos into `assets/img/Homelab/` with the same names and change `.svg` to `.png`/`.jpg` in this post. Hide your real IP addresses and login name in the photos first.
