# 0284: Get out and walk

## Context

You could only see the town through a windscreen. Chris wanted to step out of the car, as the Cook or the Farmer from the fight.

## Decision

- **Free drive only.** The other games are races or jobs in a vehicle, and getting out would break them.
- **One button** (or F, or up on a controller's D-pad) gets you out when you've stopped, and back in beside the car. More than 40 m away it brings the car to the nearest street instead, so nobody has to walk back.
- **The same controls as driving:** steer left and right, Go to run. Space, or the Brake button on a phone, jumps. H waves instead of honking, and someone nearby says hello.
- **The fight's own Cook and Farmer,** with their shapes, running and jumping. They're only downloaded the first time you get out. Whoever you were last, in a fight or on a walk, is who you are next time.
- **You're solid:** walls, posts, trees and cars stop you, and you can jump fences. Traffic stops for you in the street, and minds your parked car when you're off it. Nothing can hurt you.
- Golden lentils can be found on foot, and people's conversations overheard.

## Consequences

- Traffic can only mind one thing at a time, so while you're in the street a car may pass through yours if you left it in the road.
- You can't go inside buildings.
- The walking rules are in `src/drive/onFoot.ts`, kept apart from the fight's: that one has dodges, swings and a camera of its own.
