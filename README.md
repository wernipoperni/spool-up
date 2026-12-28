# Spool up

Start real aircraft engines by hand, switch by switch, and hear them come alive.

**[Open it in the browser](https://wernipoperni.github.io/spool-up/)** (turn the volume down first)

![Boeing B-17 at full throttle](docs/b17.png)

There is not a single sound recording in here. Your browser works out every sound live: each cylinder that fires, the blades of each compressor and propeller, the roar of the jet, the crackle of an afterburner, and how all of it changes with distance and speed as the aircraft passes.

## What you can do

- Start 28 machines in a simplified version of their real start order. A checklist tells you what to press and explains it in very plain words.
- Push the levers, light the afterburner, sweep the wings, drop the nose, fire a starter cartridge, hover on a lift fan, count down a Space Shuttle or a Saturn V.
- Listen from different places: in front, beside, behind, in the cockpit.
- Stand beside the runway at takeoff, or let it fly over your head at a speed and height of your choice.
- Watch the F-14 Tomcat fly at night and let it pass faster than sound: silence, then the bang, then the roar. The other aircraft don't have this view yet.
- Plays in 5.1 surround where the browser offers six channels, otherwise in stereo, with a switch for small speakers.

| | |
|---|---|
| Airliners | Boeing 777, Boeing 747, Airbus A380, Concorde |
| Giants | Antonov An-225 |
| Bombers | B-52 Stratofortress, B-1B Lancer, Avro Vulcan |
| Military jets | SR-71 Blackbird, F-14 Tomcat, F-4 Phantom, F-104 Starfighter, A-10, F-35B, Harrier, Saab Viggen, MiG-21, MiG-29 |
| Early jets | Me 262, V-1 |
| Piston engines | Spitfire, P-51 Mustang, Bf 109, F4U Corsair, B-17 |
| Others | AH-64 Apache, Space Shuttle, Saturn V |

32 more are in the list with a picture, but have no engine yet.

## Feedback wanted

The sounds were tuned by measuring, by comparing some of them with real recordings, and by taste, not by people who work with these machines. If you have stood next to one of them: what sounds wrong? Please open an [issue](https://github.com/wernipoperni/spool-up/issues) and name the aircraft, the moment (start, idle, full power, fly-by) and whether you listened on speakers or headphones.

What is already known to be off, and what nobody has tested yet, is in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Good to know

- Made for a computer with a mouse and decent speakers. Phones have not been tested.
- Tested in Firefox and Edge on Windows only.
- It is a toy, not a training tool. Start procedures are simplified. Shaft speeds, blade counts and temperatures come from public sources where they could be found, the rest is estimated. The top of each file in `src/dsp` says which is which.
- The code was written with Claude, an AI by Anthropic.

## How it is built

Plain JavaScript without any library or framework. `src/dsp` computes the sound, `src/ui` is the page and the drawings, and `tools/build.py` packs everything into one HTML file that also works offline with a double click: [docs/index.html](docs/index.html).

```
python tools/build.py
```

This writes `dist/Spool up.html`; the copy in `docs` is the one the web page shows. The other scripts in `tools` render the sound to a file without playing it, measure it and try out the page unattended.

## Pictures

The small photos in the aircraft list come from Wikimedia Commons and were cropped and scaled down. Each keeps its own licence. Authors, licences and links are in [photos/credits.json](photos/credits.json) and on the page under "Photo credits".
