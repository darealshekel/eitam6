# eitam6 | Eilat Run

A single-player street driving and target-range prototype for Nevi'ot and Di Zahav in Eilat. The [Vercel player](https://eitam6.vercel.app/) streams **Unreal Engine from a running Windows PC**. Vercel serves the player, not the Unreal process.

## Private friend session

1. Run the Unreal setup and launcher below. Install Microsoft Edge on the host PC.
2. Run `.\share.ps1`. Send the entire URL inside `Saved/Friend.txt` privately to one friend. Opening just the base URL does not join a game.
3. Leave the PC awake. The invite expires after two hours. Empty the contents of Friend.txt to end sharing sooner, or run `.\stop.ps1` to stop the game as well.

This is a shared single-player session, not multiplayer. Joining resets the car. Guest and host controls affect the same game. Only the Unreal stream is forwarded, not the desktop. The relay uses an isolated headless Edge session, PeerJS Cloud for signaling, and WebRTC. Connectivity and latency depend on both networks. Share with trusted friends only; peers may see each other's network addresses.

For another deployment, host just the output of `npm run build:player` and pass its HTTPS Vercel origin to `.\share.ps1 -Origin ...`.

## Play

Tested with Unreal Engine 5.9 on Windows, a DX12 GPU with hardware H.264 encoding, Git, Node.js and npm. Install the Unreal **Templates and Feature Packs** option. Use PowerShell from this directory:

```powershell
$UE = "$HOME\Epic Games\UE_5.9"
.\setup.ps1 -UE $UE
.\play.ps1 -UE $UE
```

Set `$UE` to your installation directory. Setup copies the required vehicle, shooter and character packs from your own installation, installs the pinned [Epic Pixel Streaming Infrastructure](https://github.com/EpicGamesExt/PixelStreamingInfrastructure) and builds the client. The generated maps are included. Allow time for first-run shaders.

- PC: open [localhost](http://127.0.0.1:8786/).
- Phone: use the private URL in `Saved/Phone.txt` on the same trusted Wi-Fi in landscape. Two connections max including the bridge. The URL changes on restart. Do not forward ports or share the LAN URL.
- Stop the background game and server with `.\stop.ps1`.
- For a lighter host, launch with `.\play.ps1 -Light` (960 x 480, 30 FPS, four-core limit).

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
| Reload | R | Circular arrows next to Shoot |

In the range, walk straight over the pickup pads. Empty magazines reload automatically. Release the trigger and fire again once the weapon returns. The shop under the red awnings on the left has open entrances. Some residential ground floors are accessible; upper windows use parallax, not playable rooms. Residents follow fixed paths or idle at the counters.

The UnrealEditor `-game` host loads `Content/Python/init_unreal.py` for the NPCs, projectile effects and reload handling. This is not a packaged shipping build. For a local stream check, run `node range_test.cjs` or `node range_test.cjs mobile` with no other viewer. The tests capture frames under Saved and check WebRTC audio energy. Use `node range_test.cjs shop` to capture each weapon and the shop walkthrough.

Mode changes reload the map. Walk through the range pickups to equip a weapon. The automatic vehicles use a stationary rev gesture, not a manual neutral selector. Three edited engine recordings play in the browser on input. The player estimates shifts from the streamed gear display using resolution-independent coordinates.

The Unreal host targets 1280 x 640 at 60 FPS. Guest video favors H.264 and frame rate over fixed resolution. With the game unoccupied, run `node stream/measure.cjs` for the invite or `node stream/measure.cjs host` for loopback. Both tests drive and reset the car. Reported buffer time excludes input latency, rendering and network transit.

## Development

The optional browser experiment under `web/` is separate from the Unreal player and not served on Vercel. It uses Three.js, Cannon, a simplified street mesh, procedural pedestrians, Hebrew dialogue clips and soft-particle effects. Use Python 3, `npm ci`, `npm run build:web`, then serve `dist/` on localhost port 8791. Run `npm run test:web` and `node web/motion-test.cjs` for this experiment.

- `npm run build` rebundles the browser client. Reload the tab.
- With the host running, no player connected and Edge installed, run `node sample.cjs` for the rev, upshift, deceleration and mute test, then `npm test` for simulated mobile play. Captures stay in Saved.
- To rebuild local maps, close Unreal and use `.\editor.ps1 district.py -UE $UE` and `.\editor.ps1 truck.py -UE $UE`. These overwrite generated assets under Content/Run.
- Optional: `.\audio.ps1 -Source <original-file>` uses FFmpeg to re-cut the three sounds. The original desktop video is not included.

## Map and scope

Street lines and 170 building footprints: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived geometry database in `district.json` is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). To regenerate it, put an OSM API map JSON export for bbox 34.9459,29.54925,34.9523,29.55455 at `Saved/map.json` and run `node extract.mjs`.

Building heights, surfaces, vegetation, lighting and surrounding terrain are artistic estimates, not a survey. Loose rigid-body barriers scatter on impact; buildings do not dynamically fracture. The range uses Unreal template weapons in a separate level, not seamless vehicle exit or a custom full-body IK system. The Epic templates and engine are not redistributed here.
