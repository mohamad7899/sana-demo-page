# Sana 3D Lab (experimental)
This isolated page does not modify the homepage or admin. Both models are genuine rigged Rocketbox humans (MIT), not the final Sana character art.
The renderer is adapted from Talking Avatar v0.3.0 (MIT), source revision 11d62bb3c2eae75556380ed0ce9b01ce200e4865. The adaptation adds waist-up framing, relaxed arm stance, eye gaze and additive head/spine rotations. The audio-to-viseme pipeline is upstream and runs locally. Models and inference weights are referenced at the pinned source revision; Three.js is version pinned. All license notices are in engine/.
Persian sample TTS is opt-in via the existing Sana speech endpoint; the optional local audio file never leaves the browser. Persian lip-sync accuracy is not verified; upstream was trained on English.
The experimental page requires WebGL2 and Web Audio. No main deployment, user-data collection, microphone, or new backend code.

Both characters now appear together on initial page entry and independently initialize WebGL without a model-selection or load prompt. Original portrait images are visibly labeled static fallbacks before loading or when WebGL is unavailable. Optional audio controls address each character directly and prevent overlapping speech.
