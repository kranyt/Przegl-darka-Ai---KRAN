# Paczka zasobów „Rangi” (dziob.fun)

Plakietki rang w czacie: **ADMIN** i **WŁAŚCICIEL**. Działa na Minecraft 1.21 – 1.21.x.

| Ranga | Znak do wklejenia | Kod |
|---|---|---|
| ADMIN | `` | U+E001 |
| WŁAŚCICIEL | `` | U+E002 |

Znaki są niewidoczne w zwykłym edytorze – skopiuj je z tabeli (między znakami ``).

## Ustawienie na serwerze
`server.properties`:
```
resource-pack=https://raw.githubusercontent.com/kranyt/Przegl-darka-Ai---KRAN/claude/minecraft-nations-plugin-l351li/resource-pack/Rangi.zip
resource-pack-sha1=56eaf46706dd7b241d7b8a702a3f42b3be47b180
require-resource-pack=true
```

## Prefiksy (LuckPerms)
```
/lp group admin meta setprefix 100 " "
/lp group owner meta setprefix 200 " "
```
(wklej znak z tabeli między cudzysłowy, zostaw spację po nim)
