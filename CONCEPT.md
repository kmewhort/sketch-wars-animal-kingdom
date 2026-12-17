I have an idea for a game called Sketch Wars - Animal Kingdom (the first focuses on animal combat, I might eventually have others).

The game turns sketches into animated fighters.

There are three zones across the screen, a left player staging area, a combat zone, and a right player staging area. Each player sketches animals and they animate to life and enter the combat zone.  Another variant might be on something like Jukebox, where the main screen is the battle zone and players use their phone.

Different animals should be good against other animals.  We should probably built kind of food-chain tree, with each above being stronger. And/or list actual predators/pray of each animal, and they get a strong boost against that.

Different animals should have different stats on strength, health, and speed.  As well, health (maybe others?) should be scaled based on 1) how confident the match is (as a proxy for how well the player drew the animal), and 2) how detailed the sketch is -- maybe just how many lines drawn.

After we detect the limbs, mouth, etc, the sketch animates and goes to combat, and we'll need preset combat animations for each different animal. The fighting itself is automated based on the stats...we'll have to work on some realistic fighting game mechanics based on the strength, health, speed, where there's maybe chance involved on where the animal is hit, what attack moves are used for that animal, how much damage, etc.

Each full battle will be on a particular terrain. The animals are in 2D, but maybe the scene is oblique projection so the animals can move to meet each other in different spots (there can be multiple battles going on at a time); when one wins, maybe it goes to join any other.

Strength/health/speed are also scaled by whether the animal is natural to the current habitat, and we should see maybe a toast at the top of the boost after the sketch is ready to go to battle...which is should do so after a pause, but maybe there's a button too.

The goal should be for the animal to breach to the other side.  They meet each other both coming in from both sides, and stop to fight. Maybe there's always a pause in the middle to give the other user a bit of time to counter.

As for visuals, we should see the sketch lines fly off where hit as the animal is injured and its health decreases.

For the tech underneath, we have SketchNet...probably worth fine-tuning it or retraining it to only detect animals, and to do so no a wider set (maybe generate more with PenGPT?). Maybe same for SigLIP?  We can detect joints and animate the sketches, though we'll need to generate A LOT more preset animations for walking, slithering, swimming, punching, swiping, biting, kicking, ramming, etc.  For filling in the drawn sketches, we should have a light mode where we just add colour (maybe a face if not drawn?), but by default use a very light-weight image generation (maybe even more lightweight than SD 1.5, though we can try that; or distilled only to animals?). Terrains can be pre-generated.

We should support PvP, as well as a quest (is that the right word?) mode where you go up levels and the animals get harder and harder.
