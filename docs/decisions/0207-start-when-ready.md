# 0207: The way in opens when the town is ready

## Context

The start screen showed its two choices straight away (decision 0009). Someone could pick one while the town was still loading, and then nothing seemed to happen. Chris: "The user lands on the home page and thinks they can play when they can't." The tiles also had nothing on them that looked like a button.

## Decision

- **Until the town has loaded,** the start screen shows only the sign, a message saying what's loading, and a moving bar. The choices are hidden, can't be reached with the keyboard or a controller, and a press isn't remembered.
- **Once it has loaded,** the two choices appear, each with an amber plank to press: **Open the map** and **Start driving**. The whole tile still works as the button; the plank is a label inside it, so there's one button per tile for screen readers and the keyboard.
- The bar only shows that something is happening. It isn't a percentage, since the steps take very different times on different devices.
- If loading fails, the message says so, the bar goes, and the choices stay hidden.

## Consequences

- Nobody can choose early any more, so they wait for the town and then press, rather than pressing and then waiting.
- Direct links (`#drive`, a shared stop and so on) still go straight in, after the same loading view.
