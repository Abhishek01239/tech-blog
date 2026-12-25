---
title: "{{ replace .File.ContentBaseName "-" " " | title }}"
id: "nx-000"
date: {{ .Date }}
lastmod: {{ dateFormat "2006-01-02" .Date }}
description: ""
summary: ""
categories:
  - casual-games
keywords: []
thumbnail: /images/games/{{ .File.ContentBaseName }}.webp
thumbnailAlt: ""
source: original
engine: {{ .File.ContentBaseName }}
embedUrl: ""
publisher: nexivo
licenseStatus: original
licenseReference: "Made for Nexivo; see docs/game-licenses.md"
controls:
  - "Arrow keys | Move"
restart: true
featured: false
popular: false
draft: true
---

## How to play

## Tips
