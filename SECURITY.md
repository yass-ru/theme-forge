# Security

## Reporting a problem

Please **don't** open a public issue for security problems. Use GitHub's private report instead:
go to this repository's **Security** tab and press **Report a vulnerability**. Only the
maintainer can see it.

Useful things to include: what you found, how to make it happen, and what someone could do with it.
You'll get a reply as soon as possible, and credit in the release notes if you'd like.

## What counts

- The installer changing anything outside Discord's folder and `%LOCALAPPDATA%\ThemeForge`, or
  not undoing its changes on uninstall.
- A theme made by Theme Forge loading anything from the internet without the person adding it
  themselves.
- The editor sending data anywhere.
- A release file that doesn't match its published SHA-256 checksum.

## Only download from here

The only official installer is the one on this repository's **Releases** page, built by GitHub
Actions from the public code. If someone sends you a "Theme Forge" installer any other way,
don't run it.
