# eitam6 | Eilat Run

A single-player street driving and target-range prototype for Nevi'ot and Di Zahav in Eilat. A Windows PC runs Unreal Engine; the browser receives video over WebRTC and sends controls back. This is **not** a standalone HTML game or a hosted game service.

## Play

Tested with Unreal Engine 5.9 on Windows, a DX12 GPU with hardware H.264 encoding, Git, Node.js and npm. Install the Unreal **Templates and Feature Packs** option. Use PowerShell from this directory:

```powershell
$UE = "$HOME\Epic Games\UE_5.9"
.\setup.ps1 -UE $UE
.\play.ps1 -UE $UE
```

Set `$UE` to your installation directory. Setup copies the required vehicle, shooter and character packs from your own installation, installs the pinned [Epic Pixel Streaming Infrastructure](https://github.com/EpicGamesExt/PixelStreamingInfrastructure) and builds the client. The generated maps are included. Allow time for first-run shaders.

- PC: open [localhost](http://127.0.0.1:8786/).
- Phone: use the private URL in `Saved/Phone.txt` on the same trusted Wi-Fi in landscape. One player at a time. Close the PC tab before switching. The URL changes on restart. Do not forward ports or share the URL. The LAN host uses HTTP and is intended for trusted networks only.
- Stop the background game and server with `.\stop.ps1`.

| Action | Keyboard / mouse | Touch |
| --- | --- | --- |
| Drive | W / S, A / D | Pedals and arrows |
| Handbrake | Space | Loop arrow |
| Rev while stationary | Hold Space then W | Hold handbrake and accelerator |
| Camera | Tab | Camera |
| Sports car / off-road | J / U | Vehicle icon |
| Target range | K | Footsteps |
| Walk, aim and fire | WASD, mouse, click | Stick, drag, crosshair |
| Jump / next weapon | Space / Shift | Up / loop arrow |

Mode changes reload the map. Walk through the range pickups to equip a weapon. The automatic vehicles use a stationary rev gesture, not a manual neutral selector. Three edited engine recordings play in the browser on input. The player estimates shifts from the streamed gear display at the configured 1600 x 800 resolution. Changing the HUD may need a corresponding change in `engine.js`.

## Development

- `npm run build` rebundles the browser client. Reload the tab.
- With the host running, no player connected and Edge installed, run `node sample.cjs` for the rev, upshift, deceleration and mute test, then `npm test` for simulated mobile play. Captures stay in Saved.
- To rebuild local maps, close Unreal and use `.\editor.ps1 district.py -UE $UE` and `.\editor.ps1 truck.py -UE $UE`. These overwrite generated assets under Content/Run.
- Optional: `.\audio.ps1 -Source <original-file>` uses FFmpeg to re-cut the three sounds. The original desktop video is not included.

## Map and scope

Street lines and 170 building footprints: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived geometry database in `district.json` is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). To regenerate it, put an OSM API map JSON export for bbox 34.9459,29.54925,34.9523,29.55455 at `Saved/map.json` and run `node extract.mjs`.

Building heights, surfaces, vegetation, lighting and surrounding terrain are artistic estimates, not a survey. Loose rigid-body barriers scatter on impact; buildings do not dynamically fracture. The range uses Unreal template weapons in a separate level, not seamless vehicle exit or a custom full-body IK system. The Epic templates and engine are not redistributed here.
