---
order: 3
title: "Is Abe caffeinated?"
description: "How a grinder in my kitchen tells the internet whether I've had coffee."
date: 2026-12-05
tags:
  - hacking
  - coffee
---

Green means I ground a regular coffee in the last two hours. Otherwise it says not caffeinated. Decaf still lands in the log above. It just doesn't turn the dot green.

The grinder is a Mahlkönig E64 WS on the Wi-Fi at home. A small bridge on that same network watches it. When I grind, the bridge sends the event out to a Cloudflare Worker. It only dials out, and it authenticates with an Access service token.

The Worker keeps the live state in a Durable Object and the history in D1. The line under my name is that state compared to the clock. Two hours is my rough guess at still feeling it.
