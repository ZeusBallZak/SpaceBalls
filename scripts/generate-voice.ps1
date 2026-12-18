# Generates the pre-calculated weapon announcement voice lines
# (female announcer voice) used by SpaceBalls when a powerup is collected.
#
# Uses the Windows SAPI desktop voices (System.Speech). Requires a female
# en-US voice such as "Microsoft Zira Desktop" (ships with Windows 10/11).
#
# Usage (from anywhere):
#   powershell -ExecutionPolicy Bypass -File scripts\generate-voice.ps1
#
# Output: audio/voice/<weapon>.wav for every weapon in WEAPONS:
#         blaster.wav, shotgun.wav, supershotgun.wav, machinegun.wav, duallasers.wav, quadlaser.wav, sinewavenator.wav, starpower.wav, fan.wav, powerspray.wav, homing.wav,
#         flamethrower.wav, banana.wav, comet.wav, watermelon.wav,
#         stickybomb.wav, basketball.wav, airbrush.wav, imploder.wav, mushroom.wav, lightning.wav, fart.wav, beer.wav, proteinbar.wav, cupid.wav, boomerang.wav, flood.wav, snow.wav, rain.wav, kitty.wav, roodooken.wav, comeoverhere.wav, wind.wav, rift.wav, spin.wav, dance.wav, ascension.wav, sakura.wav, disco.wav, triplemissile.wav, glitch.wav, misterfreeze.wav, buzzswarm.wav, roboto.wav, cubeworld.wav, abundance.wav, ooocolors.wav, slowmotion.wav, annihilator.wav, charlie.wav, dumpling.wav, nuke.wav (triplemissile is spoken by the announcer as "Triple missile!")
#         (16-bit mono PCM WAV, 22.05 kHz)

Add-Type -AssemblyName System.Speech

$projectRoot = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $projectRoot "audio\voice"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer

# Pick the best installed female English voice.
$voice = $synth.GetInstalledVoices() |
  Where-Object { $_.Enabled -and $_.VoiceInfo.Gender -eq 'Female' -and $_.VoiceInfo.Culture.Name -like 'en-*' } |
  Select-Object -First 1
if (-not $voice) {
  $voice = $synth.GetInstalledVoices() |
    Where-Object { $_.Enabled -and $_.VoiceInfo.Gender -eq 'Female' } |
    Select-Object -First 1
}
if (-not $voice) {
  Write-Error "No enabled female SAPI voice found. Install an English female voice (e.g. Microsoft Zira Desktop) and retry."
  exit 1
}

$synth.SelectVoice($voice.VoiceInfo.Name)
$synth.Rate = 1      # slightly brisk, announcer style (-10..10)
$synth.Volume = 100
Write-Host "Using voice: $($voice.VoiceInfo.Name) ($($voice.VoiceInfo.Culture))"

$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(
  22050,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
  [System.Speech.AudioFormat.AudioChannel]::Mono
)

$lines = [ordered]@{
  "blaster"      = "Blaster!"
  "shotgun"      = "Shotgun!"
  "supershotgun" = "Super shotgun!"
  "machinegun"   = "Machine gun!"
  "duallasers"   = "Dual lasers!"
  "quadlaser"    = "Quad laser!"
  "sinewavenator" = "Sinewavenator!"
  "starpower"    = "Star power!"
  "fan"          = "Fan!"
  "powerspray"   = "Power spray!"
  "homing"       = "Homing missiles!"
  "flamethrower" = "Flamethrower!"
  "banana"       = "Banana!"
  "comet"        = "Comet!"
  "watermelon"   = "Watermelon!"
  "stickybomb"   = "Sticky bomb!"
  "basketball"   = "Basketball!"
  "airbrush"     = "Airbrush!"
  "imploder"     = "Imploder!"
  "mushroom"     = "Mushroom!"
  "lightning"    = "Lightning!"
  "fart"         = "Fart!"
  "beer"         = "Beer bottle!"
  "proteinbar"   = "Protein bar!"
  "cupid"        = "Cupid!"
  "boomerang"    = "Boomerang!"
  "flood"        = "Flood!"
  "snow"         = "Snow!"
  "rain"         = "Rain!"
  "kitty"        = "Kitty!"
  "roodooken"    = "Roodooken!"
  "comeoverhere" = "Come over here!"
  "wind"         = "Wind!"
  "rift"         = "Rift!"
  "spin"         = "Spin!"
  "dance"        = "Dance!"
  "ascension"    = "Ascension!"
  "sakura"       = "Sakura!"
  "disco"        = "Disco!"
  "triplemissile" = "Triple missiles!"
  "glitch"       = "Glitch!"
  "misterfreeze" = "Mister Freeze!"
  "buzzswarm"    = "Buzz Swarm!"
  "roboto"       = "Roboto!"
  "cubeworld"    = "Cube World!"
  "abundance"    = "Abundance!"
  "ooocolors"    = "Ooo the colors!"
  "slowmotion"   = "Slow motion!"
  "annihilator"  = "Annihilator!"
  "charlie"      = "Charlie!"
  "dumpling"     = "Dumpling!"
  "nuke"         = "Nuke!"
  # Extended arsenal (104 added weapons, concepts #53-#156)
  "echoblaster" = "Echo blaster!"
  "bubbleshotgun" = "Bubble shotgun!"
  "dragonbreathshotgun" = "Dragon breath shotgun!"
  "gumballmachinegun" = "Gumball machine gun!"
  "helixlasers" = "Helix lasers!"
  "orbitlasers" = "Orbit lasers!"
  "zigzagzapper" = "Zigzag zapper!"
  "moonpower" = "Moon power!"
  "vacuum" = "Vacuum!"
  "frostspray" = "Frost spray!"
  "boomerangmissiles" = "Boomerang missiles!"
  "carouselmissiles" = "Carousel missiles!"
  "frostthrower" = "Frost thrower!"
  "hotpotato" = "Hot potato!"
  "asteroid" = "Asteroid!"
  "coconut" = "Coconut!"
  "magnetbomb" = "Magnet bomb!"
  "bowlingball" = "Bowling ball!"
  "stickergun" = "Sticker gun!"
  "gravityflip" = "Gravity flip!"
  "cactus" = "Cactus!"
  "staticcling" = "Static cling!"
  "sneezecloud" = "Sneeze cloud!"
  "champagne" = "Champagne!"
  "icecreambar" = "Ice cream bar!"
  "heartbreaker" = "Heartbreaker!"
  "frisbee" = "Frisbee!"
  "cloudnine" = "Cloud nine!"
  "hailstorm" = "Hailstorm!"
  "frograin" = "Frog rain!"
  "puppy" = "Puppy!"
  "risingdragon" = "Rising dragon!"
  "yoyo" = "Yo-yo!"
  "bubblebreeze" = "Bubble breeze!"
  "wormhole" = "Wormhole!"
  "wobbletop" = "Wobble top!"
  "congaline" = "Conga line!"
  "descent" = "Descent!"
  "mapletree" = "Maple tree!"
  "karaoke" = "Karaoke!"
  "pixelate" = "Pixelate!"
  "misterjelly" = "Mister Jelly!"
  "butterflyswarm" = "Butterfly swarm!"
  "kaiju" = "Kye-joo!"
  "donutworld" = "Donut world!"
  "gumballshower" = "Gumball shower!"
  "vaporwave" = "Vaporwave!"
  "fastforward" = "Fast forward!"
  "bigbang" = "Big bang!"
  "noodlesgoose" = "Noodles the goose!"
  "sushi" = "Sushi!"
  "volcano" = "Volcano!"
  "ricochetblaster" = "Ricochet blaster!"
  "peppershotgun" = "Pepper shotgun!"
  "porcupineshotgun" = "Porcupine shotgun!"
  "sewingmachinegun" = "Sewing machine gun!"
  "chopsticklasers" = "Chopstick lasers!"
  "netlasers" = "Net lasers!"
  "coilspring" = "Coil spring!"
  "pulsarpower" = "Pulsar power!"
  "bellows" = "Bellows!"
  "soapspray" = "Soap spray!"
  "torpedoes" = "Torpedoes!"
  "dartboarddarts" = "Dartboard darts!"
  "marshmallowmelter" = "Marshmallow melter!"
  "slipperyeel" = "Slippery eel!"
  "meteorcluster" = "Meteor cluster!"
  "pumpkin" = "Pumpkin!"
  "bubblegumbomb" = "Bubblegum bomb!"
  "beachball" = "Beach ball!"
  "tattoogun" = "Tattoo gun!"
  "repulsor" = "Repulsor!"
  "coralreef" = "Coral reef!"
  "balllightning" = "Ball lightning!"
  "burp" = "Burp!"
  "fizzysoda" = "Fizzy soda!"
  "energygel" = "Energy gel!"
  "matchmakerarrow" = "Matchmaker arrow!"
  "chakram" = "Chakram!"
  "trampolinefloor" = "Trampoline floor!"
  "snowglobe" = "Snow globe!"
  "candyrain" = "Candy rain!"
  "dinoworlds" = "Dino worlds!"
  "meteorfist" = "Meteor fist!"
  "lasso" = "Lasso!"
  "kitestorm" = "Kite storm!"
  "kaleidoscope" = "Kaleidoscope!"
  "tornadotot" = "Tornado tot!"
  "breakdancebattle" = "Breakdance battle!"
  "bungeejump" = "Bungee jump!"
  "willowtree" = "Willow tree!"
  "planettalentshow" = "Planet talent show!"
  "lowpoly" = "Low poly!"
  "misterbubbles" = "Mister Bubbles!"
  "fireflylanterns" = "Firefly lanterns!"
  "samurai" = "Samurai!"
  "origamiworld" = "Origami world!"
  "luckycatshower" = "Lucky cat shower!"
  "comicpanel" = "Comic panel!"
  "pausebutton" = "Pause button!"
  "slotmachine" = "Slot machine!"
  "purrcycat" = "Purrcy the cat!"
  "pizzaparty" = "Pizza party!"
  "meteorstrike" = "Meteor strike!"
}

foreach ($key in $lines.Keys) {
  $path = Join-Path $outDir "$key.wav"
  $synth.SetOutputToWaveFile($path, $format)
  $synth.Speak($lines[$key])
  $synth.SetOutputToNull()
  $size = (Get-Item $path).Length
  Write-Host ("  wrote {0} ({1} bytes)" -f $path, $size)
}

$synth.Dispose()
Write-Host "Done."
