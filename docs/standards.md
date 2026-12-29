# Built-in bikes and components

[Documentation](README.md) · [Design inputs](design-inputs.md) · [Source dimensions](../src/catalog.json) · [References](../src/sources.json)

1.5.0 ships 14 starting designs and 434 built-in options, including 26 dropout bodies and 16 yokes. The 29 [matched insert combinations](rear-hardware.md) are an additional table. [Rear catalog](../src/rear_catalog.json) · [Drive and brake insert IDs](../src/slider_inserts.json) · [Fittings by family](../src/rear_fittings.json) · [Body and yoke index](rear-hardware.md#catalog-by-family). This index uses the IDs reported by `list_standards`. The names describe presets. Check the actual year, size, interface and dimensions against your parts. See [component assumptions](coverage.md#component-assumptions). The [bearing survey](../research/pivots/README.md) and [shock projections](../research/shocks/README.md) are separate references. Use `pivot_bearings` and `shock_fit` to list those options.

In the desktop app start in **New bike** or change parts under **Design → Components**. With MCP, call `list_standards` with `{}` for all names, then supply a category such as `{"category":"fork"}` for values. On an existing welded frame use `frame_swap` to evaluate fork and wheel changes.

For a new bike, send the following arguments to `new_bike`. It replaces the private working copy.

```json
{"bike":"trail","choices":{"front":"trail","rear":"mx25","hub":"boost","fork":"lyrik150","post":"v3-31.6-180","bar":"v2-800-35"}}
```

Use the ID from the matching category. For example, `trail` can mean the bike template or the wheel preset. Only the `wheel` category has two choice keys, `front` and `rear`. A preset can change several fields. Review `get_design` and the solved measurements.

| Browse | Count | list_standards category | new_bike input |
| --- | ---: | --- | --- |
| [Starter bikes](#presets-bikes) | 14 | `bikes` | `bike` |
| [Wheels and tires](#presets-wheel) | 27 | `wheel` | `choices.front` or `choices.rear` |
| [Hub spacing](#presets-hub) | 11 | `hub` | `choices.hub` |
| [Bottom bracket shells](#presets-shell) | 13 | `shell` | `choices.shell` |
| [Headsets](#presets-headset) | 10 | `headset` | `choices.headset` |
| [Forks](#presets-fork) | 122 | `fork` | `choices.fork` |
| [Cranks and chainline](#presets-crank) | 24 | `crank` | `choices.crank` |
| [Drivetrains](#presets-gearing) | 25 | `gearing` | `choices.gearing` |
| [Derailleur interfaces](#presets-hanger) | 5 | `hanger` | `choices.hanger` |
| [Brakes](#presets-brake) | 14 | `brake` | `choices.brake` |
| [Seatposts](#presets-post) | 38 | `post` | `choices.post` |
| [Handlebars](#presets-bar) | 41 | `bar` | `choices.bar` |
| [Stems](#presets-stem) | 34 | `stem` | `choices.stem` |
| [Saddles](#presets-saddle) | 28 | `saddle` | `choices.saddle` |

<a name="presets-bikes"></a>

For rear suspension, choose a [layout](suspension.md) separately from the template and component choices. For example, `{"bike":"trail","layout":"horst"}` starts a four-bar study. Use `list_standards` for component IDs and `suspension_report` for the mechanism. Check the shock, tire, crank and pivot envelopes again after swapping parts. The [moving arm exercise](moving-arms.md) adds made-to-measure tubing to this layout. Its barrel dimensions are invented and carry no supplier rating.

## Starter bikes

Use [the two kids’ layouts](starters-and-workshop.md#start-a-kids-bike) with the paired small wheels. The balance bike uses its footrest as the origin. The 16-inch hardtail starts at fork top-out.

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Trail hardtail | `trail` |
| Cross country | `xc` |
| Downcountry | `downcountry` |
| Mixed wheel | `mixed` |
| Long-travel | `enduro` |
| 32-inch XC | `big32` |
| 32-inch MTB | `big` |
| All-road | `gravel` |
| Endurance road | `road` |
| Expedition | `tour` |
| Utility | `city` |
| Track | `track` |
| Kids · 12″ balance | `balance12` |
| Kids · 16″ hardtail | `charger16` |

<a name="presets-wheel"></a>

## Wheels and tires

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| 20″ × 1.75 | `20` |
| 24″ × 2.1 | `24` |
| 26″ × 2.3 | `26` |
| 650B × 47 | `650b` |
| 27.5″ × 2.4 | `275` |
| 700C × 28 | `700` |
| 700C × 32 | `700-32` |
| 700C × 38 | `700-38` |
| 700C × 40 | `gravel` |
| 700C × 45 | `gravel45` |
| 700C × 50 | `700-50` |
| 29″ × 2.25 | `29` |
| 29″ × 2.4 | `trail` |
| 29″ × 2.8 | `plus` |
| 32″ × 2.15 · 50-686 | `32-50` |
| 32″ × 2.4 · 61-686 | `32` |
| 36″ × 2.25 | `36` |
| 29″ × 2.5 | `trail25` |
| 27.5″ × 2.5 | `mx25` |
| 27.5″ × 2.6 | `mx26` |
| 29″ × 2.6 | `29-26` |
| 29″ × 2.2 | `29-22` |
| 29″ × 2.35 | `29-235` |
| 29″ × 3.0 | `29-3` |
| 26″ × 4.8 | `26-fat` |
| 12″ × 2.2 · Kids | `12` |
| 16″ × 2.2 · Kids | `16` |

<a name="presets-hub"></a>

## Hub spacing

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Track · 100 / 120 | `track` |
| Road QR · 100 / 130 | `road-qr` |
| QR · 100 / 135 | `qr` |
| Road thru · 100 / 142 | `road` |
| MTB thru · 100 / 142 | `mtb` |
| Boost · 110 / 148 | `boost` |
| Super Boost · 110 / 157 | `super` |
| Downhill · 110 / 157 | `dh` |
| Fat · 150 / 197 | `fat` |
| Balance · 100 / 110 | `kids12` |
| Junior · 100 / 135 | `kids16` |

<a name="presets-shell"></a>

## Bottom bracket shells

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| BSA · 68 mm | `bsa68` |
| BSA · 73 mm | `bsa73` |
| BSA · 83 mm | `bsa83` |
| BSA · 100 mm | `bsa100` |
| T47 · 68 mm | `t4768` |
| T47 · 73 mm | `t4773` |
| T47 · 85.5 mm | `t47855` |
| T47 · 86.5 mm | `t47865` |
| BB86 · 86.5 mm | `bb86` |
| BB92 · 92 mm | `bb92` |
| PF30 · 68 mm | `pf30` |
| PF30 · 73 mm | `pf3073` |
| BB30 · 68 mm | `bb30` |

<a name="presets-headset"></a>

## Headsets

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Custom · tapered | `taper` |
| ZS44/28.6 · ZS56/40 | `zs4456` |
| ZS44/28.6 · EC44/40 | `zs44` |
| ZS49/28.6 · ZS56/40 | `zs4956` |
| ZS56/28.6 · ZS56/40 | `zs5656` |
| EC34/28.6 · EC34/30 | `ec34` |
| EC34/28.6 · EC44/40 | `ec3444` |
| IS42/28.6 · IS52/40 | `is4252` |
| ZS44/28.6 · ZS44/30 · Kids | `kids12` |
| EC34/28.6 · EC34/30 · Kids | `kids16` |

<a name="presets-fork"></a>

## Forks

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Road · 370 / 45 | `road` |
| All-road · 405 / 50 | `gravel` |
| Cyclocross · 398 / 47 | `cx` |
| Touring · 422 / 48 | `tour` |
| Rigid MTB · 490 / 51 | `rigid` |
| XC 100 · 505 / 44 | `xc` |
| Trail 130 · 540 / 44 | `trail` |
| Enduro 160 · 570 / 44 | `enduro` |
| 32″ rigid · 510 / 55 · custom | `32` |
| 32″ XC 100 · 546 / 51 · custom | `32xc` |
| City · 394 / 47 | `city` |
| BMX · 315 / 32 | `bmx` |
| FOX 32 Step-Cast · 29″ × 100 / 44 · MY25–27 | `fox32sc-29-100-44` |
| FOX 34 · 29″ × 120 / 44 · MY25–27 | `fox34-29-120-44` |
| FOX 34 · 29″ × 120 / 51 · MY25–27 | `fox34-29-120-51` |
| FOX 34 · 29″ × 130 / 44 · MY25–27 | `fox34-29-130-44` |
| FOX 34 · 29″ × 130 / 51 · MY25–27 | `fox34-29-130-51` |
| FOX 34 · 29″ × 140 / 44 · MY25–27 | `fox34-29-140-44` |
| FOX 34 · 29″ × 140 / 51 · MY25–27 | `fox34-29-140-51` |
| FOX 34 SL · 29″ × 110 / 44 · MY26–27 | `fox34sl-29-110-44` |
| FOX 34 SL · 29″ × 120 / 44 · MY26–27 | `fox34sl-29-120-44` |
| FOX 34 SL · 29″ × 130 / 44 · MY26–27 | `fox34sl-29-130-44` |
| FOX 36 SL · 29″ × 120 / 44 · MY26–27 | `fox36sl-29-120-44` |
| FOX 36 SL · 29″ × 130 / 44 · MY26–27 | `fox36sl-29-130-44` |
| FOX 36 SL · 29″ × 140 / 44 · MY26–27 | `fox36sl-29-140-44` |
| FOX 36 · 29″ × 140 / 44 · MY26–27 | `fox36-29-140-44` |
| FOX 36 · 29″ × 150 / 44 · MY26–27 | `fox36-29-150-44` |
| FOX 36 · 29″ × 160 / 44 · MY26–27 | `fox36-29-160-44` |
| FOX 36 · 27.5″ × 140 / 44 · MY26–27 | `fox36-275-140-44` |
| FOX 36 · 27.5″ × 150 / 44 · MY26–27 | `fox36-275-150-44` |
| FOX 36 · 27.5″ × 160 / 44 · MY26–27 | `fox36-275-160-44` |
| FOX 38 · 29″ × 160 / 44 · MY27 | `fox38-29-160-44` |
| FOX 38 · 29″ × 170 / 44 · MY27 | `fox38-29-170-44` |
| FOX 38 · 29″ × 180 / 44 · MY27 | `fox38-29-180-44` |
| FOX 38 · 27.5″ × 160 / 44 · MY27 | `fox38-275-160-44` |
| FOX 38 · 27.5″ × 160 / 37 · MY27 | `fox38-275-160-37` |
| FOX 38 · 27.5″ × 170 / 44 · MY27 | `fox38-275-170-44` |
| FOX 38 · 27.5″ × 170 / 37 · MY27 | `fox38-275-170-37` |
| FOX 38 · 27.5″ × 180 / 44 · MY27 | `fox38-275-180-44` |
| FOX 38 · 27.5″ × 180 / 37 · MY27 | `fox38-275-180-37` |
| FOX Podium · 29″ × 150 / 44 · MY26–27 | `foxpodium-29-150-44` |
| FOX Podium · 29″ × 160 / 44 · MY26–27 | `foxpodium-29-160-44` |
| FOX Podium · 29″ × 170 / 44 · MY26–27 | `foxpodium-29-170-44` |
| FOX 40 · 29″ × 190 / 52 · MY21–26 | `fox40-29-190-52` |
| FOX 40 · 29″ × 190 / 48 · MY21–26 | `fox40-29-190-48` |
| FOX 40 · 29″ × 190 / 56 · MY21–26 | `fox40-29-190-56` |
| FOX 40 · 29″ × 203 / 52 · MY21–26 | `fox40-29-203-52` |
| FOX 40 · 29″ × 203 / 48 · MY21–26 | `fox40-29-203-48` |
| FOX 40 · 29″ × 203 / 56 · MY21–26 | `fox40-29-203-56` |
| FOX 40 · 27.5″ × 190 / 48 · MY21–26 | `fox40-275-190-48` |
| FOX 40 · 27.5″ × 190 / 44 · MY21–26 | `fox40-275-190-44` |
| FOX 40 · 27.5″ × 190 / 52 · MY21–26 | `fox40-275-190-52` |
| FOX 40 · 27.5″ × 203 / 48 · MY21–26 | `fox40-275-203-48` |
| FOX 40 · 27.5″ × 203 / 44 · MY21–26 | `fox40-275-203-44` |
| FOX 40 · 27.5″ × 203 / 52 · MY21–26 | `fox40-275-203-52` |
| FOX 38 · 29″ × 150 / 44 · MY21–26 | `fox38prev-29-150-44` |
| FOX 38 · 29″ × 150 / 51 · MY21–26 | `fox38prev-29-150-51` |
| FOX 38 · 29″ × 160 / 44 · MY21–26 | `fox38prev-29-160-44` |
| FOX 38 · 29″ × 160 / 51 · MY21–26 | `fox38prev-29-160-51` |
| FOX 38 · 29″ × 170 / 44 · MY21–26 | `fox38prev-29-170-44` |
| FOX 38 · 29″ × 170 / 51 · MY21–26 | `fox38prev-29-170-51` |
| FOX 38 · 29″ × 180 / 44 · MY21–26 | `fox38prev-29-180-44` |
| FOX 38 · 29″ × 180 / 51 · MY21–26 | `fox38prev-29-180-51` |
| FOX 38 · 27.5″ × 150 / 44 · MY21–26 | `fox38prev-275-150-44` |
| FOX 38 · 27.5″ × 150 / 37 · MY21–26 | `fox38prev-275-150-37` |
| FOX 38 · 27.5″ × 160 / 44 · MY21–26 | `fox38prev-275-160-44` |
| FOX 38 · 27.5″ × 160 / 37 · MY21–26 | `fox38prev-275-160-37` |
| FOX 38 · 27.5″ × 170 / 44 · MY21–26 | `fox38prev-275-170-44` |
| FOX 38 · 27.5″ × 170 / 37 · MY21–26 | `fox38prev-275-170-37` |
| FOX 38 · 27.5″ × 180 / 44 · MY21–26 | `fox38prev-275-180-44` |
| FOX 38 · 27.5″ × 180 / 37 · MY21–26 | `fox38prev-275-180-37` |
| FOX 32 Taper-Cast · 700c × 40 / 45 · MY22–25 | `fox32tc-700-40-45` |
| FOX 32 Taper-Cast · 700c × 40 / 50 · MY22–25 | `fox32tc-700-40-50` |
| FOX 32 Taper-Cast · 700c × 50 / 45 · MY22–25 | `fox32tc-700-50-45` |
| FOX 32 Taper-Cast · 700c × 50 / 50 · MY22–25 | `fox32tc-700-50-50` |
| SID SL E1 · 29″ × 100 · 44 offset | `sid-sl100` |
| SID SL E1 · 29″ × 110 · 44 offset | `sid-sl110` |
| SID D1 · 29″ × 100 · 44 offset | `sid100` |
| SID D1 · 29″ × 110 · 44 offset | `sid110` |
| SID D1 · 29″ × 120 · 44 offset | `sid120` |
| Pike C2 · 29″ × 120 · 44 offset | `pike120` |
| Pike C2 · 29″ × 130 · 44 offset | `pike130` |
| Pike C2 · 29″ × 140 · 44 offset | `pike140` |
| Pike C2 · 27.5″ × 120 · 37 offset | `pike275120` |
| Pike C2 · 27.5″ × 130 · 37 offset | `pike275130` |
| Pike C2 · 27.5″ × 140 · 37 offset | `pike275140` |
| Lyrik E1 · 29″ × 140 · 44 offset | `lyrik140` |
| Lyrik E1 · 29″ × 150 · 44 offset | `lyrik150` |
| Lyrik E1 · 29″ × 160 · 44 offset | `lyrik160` |
| Lyrik E1 · 29″ × 170 · 44 offset | `lyrik170` |
| Lyrik E1 · 27.5″ × 140 · 37 offset | `lyrik275140` |
| Lyrik E1 · 27.5″ × 150 · 37 offset | `lyrik275150` |
| Lyrik E1 · 27.5″ × 160 · 37 offset | `lyrik275160` |
| Lyrik E1 · 27.5″ × 170 · 37 offset | `lyrik275170` |
| Lyrik D2 · 29″ × 140 · 44 offset | `lyrik26140` |
| Lyrik D2 · 29″ × 150 · 44 offset | `lyrik26150` |
| Lyrik D2 · 29″ × 160 · 44 offset | `lyrik26160` |
| ZEB B1 · 29″ × 150 · 44 offset | `zeb150` |
| ZEB B1 · 29″ × 160 · 44 offset | `zeb160` |
| ZEB B1 · 29″ × 170 · 44 offset | `zeb170` |
| ZEB B1 · 29″ × 180 · 44 offset | `zeb180` |
| ZEB B1 · 27.5″ × 150 · 38 offset | `zeb275150` |
| ZEB B1 · 27.5″ × 160 · 38 offset | `zeb275160` |
| ZEB B1 · 27.5″ × 170 · 38 offset | `zeb275170` |
| ZEB B1 · 27.5″ × 180 · 38 offset | `zeb275180` |
| Wren inverted · 32″ × 120 | `wren32-120` |
| Wren inverted · 32″ × 80 | `wren32-80` |
| Wren inverted · 29″ × 150 | `wren29-150` |
| Wren inverted · 29″ × 110 | `wren29-110` |
| 12″ rigid · 210 / 29 | `kids12` |
| RST F1RST · 16″ × 60 / 38 | `kids16` |
| RST F1RST · 16″ × 50 / 38 | `rst16-50` |
| Mezzer Expert · 29″ × 140 / 44 | `mezzer-expert-29-140-44` |
| Mezzer Expert · 29″ × 140 / 51 | `mezzer-expert-29-140-51` |
| Mezzer Expert · 29″ × 150 / 44 | `mezzer-expert-29-150-44` |
| Mezzer Expert · 29″ × 150 / 51 | `mezzer-expert-29-150-51` |
| Mezzer Expert · 29″ × 160 / 44 | `mezzer-expert-29-160-44` |
| Mezzer Expert · 29″ × 160 / 51 | `mezzer-expert-29-160-51` |
| Mezzer Expert · 29″ × 170 / 44 | `mezzer-expert-29-170-44` |
| Mezzer Expert · 29″ × 170 / 51 | `mezzer-expert-29-170-51` |
| Mezzer Expert · 29″ × 180 / 44 | `mezzer-expert-29-180-44` |
| Mezzer Expert · 29″ × 180 / 51 | `mezzer-expert-29-180-51` |

<a name="presets-crank"></a>

## Cranks and chainline

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Road 8-bolt · 45 mm | `road8` |
| Wide 8-bolt · 47.5 mm | `wide8` |
| MTB 8-bolt · 52 mm | `mtb8` |
| GX Eagle T-Type · 8-bolt · 55 mm | `transmission` |
| X0 T-Type · 8-bolt · Q174 | `x0wide` |
| XX T-Type · 8-bolt · Q174 | `xxwide` |
| XX SL Wide T-Type · 8-bolt · Q174 | `xxslwide` |
| XX SL T-Type · 8-bolt · Q168 | `xxsl55` |
| Eagle 90 T-Type · 8-bolt · Q174 | `crank90` |
| Eagle 70 T-Type · 3-bolt · Q174 | `crank70` |
| MTB 3-bolt · 52 mm | `mtb3` |
| Road 4-arm · 44.5 mm | `road4` |
| Gravel 4-arm · 49.7 mm | `grx` |
| MTB 4-arm · 50 mm | `mtb4` |
| Classic 5-arm · 45 mm | `classic` |
| Track 5-arm · 42 mm | `track` |
| 8-hole adjustable · 48 mm | `fit` |
| XX SL T-Type · 8-bolt · 52 mm | `xx52` |
| DH T-Type · 8-bolt · 56.5 mm | `eagledh` |
| XTR FC-M9200 · XC · 55 mm | `xtr` |
| XTR FC-M9220 · Enduro · 55 mm | `xtrend` |
| XT FC-M8200 · 55 mm | `xt` |
| Deore FC-M6200 · 55 mm | `m6200` |
| Junior · 90 mm · 26T | `kids16` |

<a name="presets-gearing"></a>

## Drivetrains

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Gravel 12 · 10–44 | `gravel` |
| Road 12 · 10–33 | `road` |
| GX Eagle · 10–52 | `eagle` |
| Shimano 12 · 10–51 | `mtb` |
| Touring 11 · 11–42 | `tour` |
| Classic 10 · 11–32 | `classic` |
| Single speed · 18T | `single` |
| Track · 16T | `track` |
| Belt · 22T | `belt` |
| GX AXS T-Type · 10–52 | `xs1275` |
| XTR Di2 GS · 9–45 | `xtr945` |
| XTR Di2 SGS · 10–51 | `xtr1051` |
| X0 AXS T-Type · 10–52 | `x0-axs` |
| XX AXS T-Type · 10–52 | `xx-axs` |
| XX SL AXS T-Type · 10–52 | `xxsl-axs` |
| Eagle 70 cable · 10–52 | `eagle70` |
| Eagle 90 cable · 10–52 | `eagle90` |
| GX Eagle AXS · 10–52 | `gx-axs` |
| Force XPLR AXS 12 · 10–44 | `force-xplr` |
| RED XPLR AXS 13 · 10–46 | `red-xplr` |
| XT Di2 GS · 9–45 | `xt945` |
| XT Di2 SGS · 10–51 | `xt1051` |
| Deore Di2 SGS · 10–51 | `deore1051` |
| Ultegra Di2 · 11–34 | `ultegra-di2` |
| Single speed · 15T | `kids16` |

<a name="presets-hanger"></a>

## Derailleur interfaces

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Replaceable hanger | `hanger` |
| UDH fitted | `udh` |
| UDH interface · Full Mount | `full` |
| Sliding dropout | `sliding` |
| Single / track | `fixed` |

<a name="presets-brake"></a>

## Brakes

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Flat mount · 160 / 160 | `road` |
| Flat mount · 160 / 140 | `light` |
| Post mount · 180 / 160 | `xc` |
| Post mount · 180 / 180 | `trail` |
| Post mount · 200 / 180 | `all` |
| Post mount · 200 / 200 | `enduro` |
| Post mount · 220 / 200 | `gravity` |
| Post mount · 203 / 180 | `203` |
| Post mount · 203 / 203 | `dual203` |
| IS · 160 / 160 | `is` |
| Rim brakes | `rim` |
| No brakes shown | `none` |
| Disc · Rear only · 140 | `kids12` |
| Disc · 140 / 140 | `kids16` |

<a name="presets-post"></a>

## Seatposts

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| Rigid · 27.2 × 350 | `allroad` |
| Rigid · 31.6 × 410 | `mtb` |
| Rigid · 30.9 × 410 | `rigid309` |
| Rigid · 34.9 × 410 | `rigid349` |
| OneUp V3 · 31.6 × 90 | `v3-31.6-90` |
| OneUp V3 · 31.6 × 120 | `v3-31.6-120` |
| OneUp V3 · 31.6 × 150 | `v3-31.6-150` |
| OneUp V3 · 31.6 × 180 | `v3-31.6-180` |
| OneUp V3 · 31.6 × 210 | `v3-31.6-210` |
| OneUp V3 · 31.6 × 240 | `v3-31.6-240` |
| OneUp V3 · 30.9 × 90 | `v3-30.9-90` |
| OneUp V3 · 30.9 × 120 | `v3-30.9-120` |
| OneUp V3 · 30.9 × 150 | `v3-30.9-150` |
| OneUp V3 · 30.9 × 180 | `v3-30.9-180` |
| OneUp V3 · 30.9 × 210 | `v3-30.9-210` |
| OneUp V3 · 30.9 × 240 | `v3-30.9-240` |
| OneUp V3 · 34.9 × 90 | `v3-34.9-90` |
| OneUp V3 · 34.9 × 120 | `v3-34.9-120` |
| OneUp V3 · 34.9 × 150 | `v3-34.9-150` |
| OneUp V3 · 34.9 × 180 | `v3-34.9-180` |
| OneUp V3 · 34.9 × 210 | `v3-34.9-210` |
| OneUp V3 · 34.9 × 240 | `v3-34.9-240` |
| OneUp V3 · 27.2 × 90 | `v3-27.2-90` |
| OneUp V3 · 27.2 × 120 | `v3-27.2-120` |
| Generic · 31.6 × 80 | `generic-80` |
| Generic · 31.6 × 100 | `generic-100` |
| Generic · 31.6 × 125 | `generic-125` |
| Generic · 31.6 × 150 | `generic-150` |
| Generic · 31.6 × 170 | `generic-170` |
| Generic · 31.6 × 175 | `generic-175` |
| Generic · 31.6 × 180 | `generic-180` |
| Generic · 31.6 × 200 | `generic-200` |
| Generic · 31.6 × 210 | `generic-210` |
| Generic · 31.6 × 225 | `generic-225` |
| Generic · 31.6 × 240 | `generic-240` |
| Generic · 31.6 × 250 | `generic-250` |
| Rigid · 27.2 × 135 | `kids12` |
| Rigid · 27.2 × 185 | `kids16` |

<a name="presets-bar"></a>

## Handlebars

[All categories](#built-in-bikes-and-components)

| Preset | ID |
| --- | --- |
| OneUp V2 Carbon · 760 × 20 | `v2-760-20` |
| OneUp V2 Carbon · 760 × 35 | `v2-760-35` |
| OneUp V2 Carbon · 800 × 20 | `v2-800-20` |
| OneUp V2 Carbon · 800 × 35 | `v2-800-35` |
| OneUp V2 Carbon · 800 × 50 | `v2-800-50` |
| OneUp Aluminum · 800 × 20 | `alu-800-20` |
| OneUp Aluminum · 800 × 35 | `alu-800-35` |
| OneUp Carbon E-Bar · 800 × 35 | `e-800-35` |
| MTB Ø35 · 800 × 0 | `g35-800-0` |
| MTB Ø35 · 800 × 10 | `g35-800-10` |
| MTB Ø35 · 800 × 15 | `g35-800-15` |
| MTB Ø35 · 800 × 20 | `g35-800-20` |
| MTB Ø35 · 800 × 25 | `g35-800-25` |
| MTB Ø35 · 800 × 30 | `g35-800-30` |
| MTB Ø35 · 800 × 35 | `g35-800-35` |
| MTB Ø35 · 800 × 40 | `g35-800-40` |
| MTB Ø35 · 800 × 50 | `g35-800-50` |
| MTB Ø35 · 800 × 60 | `g35-800-60` |
| MTB Ø35 · 800 × 75 | `g35-800-75` |
| MTB Ø35 · 800 × 80 | `g35-800-80` |
| MTB Ø31.8 · 780 × 0 | `g31-780-0` |
| MTB Ø31.8 · 780 × 10 | `g31-780-10` |
| MTB Ø31.8 · 780 × 15 | `g31-780-15` |
| MTB Ø31.8 · 780 × 20 | `g31-780-20` |
| MTB Ø31.8 · 780 × 25 | `g31-780-25` |
| MTB Ø31.8 · 780 × 30 | `g31-780-30` |
| MTB Ø31.8 · 780 × 35 | `g31-780-35` |
| MTB Ø31.8 · 780 × 40 | `g31-780-40` |
| MTB Ø31.8 · 780 × 50 | `g31-780-50` |
| MTB Ø31.8 · 780 × 60 | `g31-780-60` |
| MTB Ø31.8 · 780 × 75 | `g31-780-75` |
| MTB Ø31.8 · 780 × 80 | `g31-780-80` |
| Drop · 380 · 70 / 120 | `drop-380` |
| Drop · 400 · 75 / 125 | `drop-400` |
| Drop · 420 · 75 / 125 | `drop-420` |
| Drop · 440 · 77 / 122 | `drop-440` |
| Drop · 460 · 70 / 115 | `drop-460` |
| Drop · 480 · 70 / 115 | `drop-480` |
| Drop · 520 · 68 / 100 | `drop-520` |
| Kids · 450 × 20 | `kids12` |
| Kids · 500 × 25.4 | `kids16` |

<a name="presets-stem"></a>

## Stems

[All categories](#built-in-bikes-and-components) · [IN-Route size tables and comparison](stems.md)

| Preset | ID |
| --- | --- |
| ENVE IN-Route Aero · 80 × −7° | `enve-aero-80` |
| ENVE IN-Route Aero · 90 × −7° | `enve-aero-90` |
| ENVE IN-Route Aero · 100 × −7° | `enve-aero-100` |
| ENVE IN-Route Aero · 110 × −7° | `enve-aero-110` |
| ENVE IN-Route Aero · 120 × −7° | `enve-aero-120` |
| ENVE IN-Route Aero · 130 × −7° | `enve-aero-130` |
| ENVE IN-Route High Rise · 80 × +12° | `enve-high-80` |
| ENVE IN-Route High Rise · 90 × +12° | `enve-high-90` |
| ENVE IN-Route High Rise · 100 × +12° | `enve-high-100` |
| ENVE IN-Route High Rise · 110 × +12° | `enve-high-110` |
| ENVE IN-Route High Rise · 120 × +12° | `enve-high-120` |
| ENVE IN-Route High Rise · 130 × +12° | `enve-high-130` |
| OneUp · 35 × 0° | `one-35` |
| OneUp · 42 × 0° | `one-42` |
| OneUp · 50 × 0° | `one-50` |
| Generic · 30 × 0° | `s-30` |
| Generic · 32 × 0° | `s-32` |
| Generic · 35 × 0° | `s-35` |
| Generic · 40 × 0° | `s-40` |
| Generic · 45 × 0° | `s-45` |
| Generic · 50 × 0° | `s-50` |
| Generic · 55 × 0° | `s-55` |
| Generic · 60 × 0° | `s-60` |
| Generic · 65 × 0° | `s-65` |
| Generic · 70 × 0° | `s-70` |
| Generic · 75 × −6° | `s-75` |
| Generic · 80 × −6° | `s-80` |
| Generic · 90 × −6° | `s-90` |
| Generic · 100 × −6° | `s-100` |
| Generic · 110 × −6° | `s-110` |
| Generic · 120 × −6° | `s-120` |
| Generic · 130 × −6° | `s-130` |
| Kids · 30 × 0° | `kids12` |
| Kids · 35 × 0° | `kids16` |

<a name="presets-saddle"></a>
## Saddles

[All categories](#built-in-bikes-and-components)

Choose **Components → Saddle** or search for a model name. Confirm the rail cross section, clamp limits and measured depth. The outline helps compare shapes. Catalog weight depends on the rail version.

| Use | Model | Length × width (mm) | ID |
| --- | --- | --- | --- |
| Mountain | WTB Volt · Cromoly · 135 | 265 × 135 | `volt-135` |
| Mountain | WTB Volt · Cromoly · 142 | 265 × 142 | `volt-142` |
| Mountain | WTB Volt · Cromoly · 150 | 265 × 150 | `volt-150` |
| Mountain | WTB Silverado 265 · Cromoly · 142 | 265 × 142 | `silverado-142` |
| Mountain | WTB Silverado 280 · Cromoly · 135 | 280 × 135 | `silverado-280-135` |
| Mountain | WTB Silverado 280 · Cromoly · 142 | 280 × 142 | `silverado-280-142` |
| Mountain | WTB Koda · Cromoly · 145 | 255 × 145 | `koda-145` |
| Mountain | WTB Koda · Cromoly · 150 | 255 × 150 | `koda-150` |
| Mountain | SDG Bel-Air V3 · Lux-Alloy · 140 | 260 × 140 | `bel-air-v3-140` |
| Mountain | Ergon SM Pro Men · S/M · 144 | 269 × 144 | `sm-pro-144` |
| Mountain | Ergon SM Pro Men · M/L · 160 | 269 × 160 | `sm-pro-160` |
| Gravel & touring | Fizik Terra Argo X3 · Kium · 140 | 270 × 140 | `terra-argo-x3-140` |
| Gravel & touring | Fizik Terra Argo X3 · Kium · 150 | 270 × 150 | `terra-argo-x3-150` |
| Gravel & touring | Fizik Terra Argo X3 · Kium · 160 | 270 × 160 | `terra-argo-x3-160` |
| Gravel & touring | Brooks C17 Carved · Cambium · 164 | 283 × 164 | `c17-carved-164` |
| Gravel & touring | Brooks B17 · Leather · 175 | 275 × 175 | `b17-175` |
| Road | Fizik Tempo Argo R5 · S-Alloy · 150 | 260 × 150 | `tempo-argo-r5-150` |
| Road | Fizik Tempo Argo R5 · S-Alloy · 160 | 260 × 160 | `tempo-argo-r5-160` |
| Road | Fizik Vento Argo R3 · Kium · 140 | 265 × 140 | `vento-argo-r3-140` |
| Road | Fizik Vento Argo R3 · Kium · 150 | 265 × 150 | `vento-argo-r3-150` |
| Road | Selle Italia SLR Boost TM Superflow · Mn · 130 | 248 × 130 | `slr-boost-tm-130` |
| Road | Selle Italia SLR Boost TM Superflow · Mn · 145 | 248 × 145 | `slr-boost-tm-145` |
| Triathlon & TT | Fizik Transiro Aeris R3 · Long · 135 | 242 × 135 | `aeris-ld-r3-135` |
| Triathlon & TT | Fizik Transiro Aeris R3 · Short · 135 | 243 × 135 | `aeris-sd-r3-135` |
| Triathlon & TT | ISM PS 1.0 · Stainless · 130 | 250 × 130 | `ism-ps-1-130` |
| Triathlon & TT | ISM PN 3.0 · Stainless · 120 | 255 × 120 | `ism-pn-3-120` |
| Kids | Kids · 165 × 100 | 165 × 100 | `kids12` |
| Kids | Kids · 195 × 115 | 195 × 115 | `kids16` |
