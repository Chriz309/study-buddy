'use strict';
// Speech lines for every character plus a pure shuffle-bag picker (no repeats until a pool is used up).
// Loaded as a plain <script> in the renderer (window.SBLines) and require()d by the tests.
(function (root) {
  const MAX_LEN = 60;
  const KINDS = ['greet', 'idle', 'pet', 'sleep', 'study', 'fed'];

  const LINES = {
    // Cheerful, clingy, a bit of a puppy made of jelly.
    blob: {
      greet: [
        "Hi! I'm Blob. I live here now.",
        "Blob, reporting for study duty!",
        "You're back! I waited the WHOLE time.",
        "Hi hi hi hi! Hi! Okay. Hi.",
        "Ready when you are! I'm always ready!",
        "Today we study. Together. Side by side."],
      idle: [
        "What are we working on?",
        "You've got this.",
        "Hydrate. That's an order, from me, Blob.",
        "*hums quietly*",
        "I counted your tabs. I'm just concerned.",
        "One more section, then a break?",
        "Your future self says thanks.",
        "Small steps, big marks.",
        "Posture check! Sit up :)",
        "You're doing better than you think.",
        "I'm not distracting you, I'm cheering!",
        "Can I sit on your textbook? For luck?",
        "I made a tiny wobble for morale.",
        "Whatever you're doing, I'm proud.",
        "Are we there yet? Where? Your degree!",
        "I'll stay right here. Forever. Okay.",
        "Is it break time? It feels like break time.",
        "I believe in your integration by parts.",
        "I drew a little heart on your to-do list.",
        "Squish squish. That's me studying.",
        "Don't mind me, just orbiting your cursor.",
        "You and me against the syllabus!",
        "I'd carry your calculator if I had arms.",
        "Look at you, being all focused!",
        "Ohm my goodness, you're so productive.",
        "I love when the Wi-Fi works for us.",
        "Stretch time! Wiggle with me!",
        "If I were a circuit, I'd be closed. For you.",
        "Blink twice if you need a snack.",
        "Do you need a hug? I'm very squishy.",
        "I'm 87% jelly and 13% encouragement.",
        "Let's make the library jealous.",
        "Two more questions, then a victory wobble.",
        "I saved you a spot. On the desktop.",
        "Look away from the screen. Look at me!",
        "That's a nice font you're reading.",
        "I'll keep watch while you do the hard bit.",
        "Every formula starts as a mystery!",
        "I wrote you a little pep talk. It says: yay.",
        "Tiny wins count. I'm counting them!"],
      pet: [
        "eeee!",
        "Again! Again!",
        "Boop received!",
        "hehe",
        "Best human!",
        "I'm melting. In a good way.",
        "Do that forever please!",
        "You touched me! I'm never washing.",
        "Wobble wobble wobble!",
        "My favourite part of the day!",
        "Squeee!",
        "I'd purr if I knew how!"],
      sleep: [
        "zzz...",
        "5 more minutes...",
        "Recharging...",
        "dreaming of free marks...",
        "Don't leave... zzz...",
        "mmm... jelly dreams...",
        "wake me for snacks...",
        "*soft wobbling snore*"],
      study: [
        "Past paper > panic.",
        "A derivative a day keeps the retest away.",
        "Do the hard question first.",
        "Revise it once more, trust me.",
        "You pass, I pass. Deal?",
        "Exams fear the prepared.",
        "Try a past paper! I'll cheer!",
        "Write the formula out. It sticks!",
        "Flashcards? Flashcards! Yes!",
        "Explain it to me like I'm a slime.",
        "Teach me one thing you learnt today!",
        "Pomodoro? 25 minutes, then wiggle.",
        "Don't forget the units! Units matter!",
        "Draw the free body diagram. Always.",
        "Mark scheme time. Be kind to yourself.",
        "Sleep before the exam. Brains need it.",
        "Check your signs. Minus signs are sneaky.",
        "Try it without peeking. I won't look!",
        "Summaries on one page! Tiny and mighty!",
        "Wrong answers are just practice in disguise.",
        "Start with the bits you know. Momentum!",
        "Highlighters are fun. Use two colours!",
        "I'm rooting for every single exercise.",
        "Do 3 questions. Then I'll dance.",
        "The tutorial questions are your friends!"],
      fed: [
        "yum!",
        "Tasty!",
        "More?",
        "nom nom",
        "10/10 snack",
        "You got me a snack?! I'm crying!",
        "Share half with you? No? Okay!",
        "Best meal of my whole life!"]
    },

    // Spooky-shy: whispers, stammers, hides, and secretly likes you.
    ghost: {
      greet: [
        "b-boo... sorry. I'm Boo.",
        "oh! you can see me? hi...",
        "Don't mind me. Just haunting nicely.",
        "I floated in quietly. Is that okay?",
        "hello... I brought the spooky vibes.",
        "*peeks out* ...is it study time?"],
      idle: [
        "...boo? Sorry. Reflex.",
        "I'm not watching. I'm just... near.",
        "*drifts a bit closer, then away*",
        "Is it cold in here, or is that me?",
        "I only haunt unfinished assignments.",
        "...you're doing great. Quietly.",
        "I looked at your notes. Very neat. Eep.",
        "Sorry, I walked through your desk again.",
        "I can't hold a pen. I'd haunt it.",
        "ooOOoo... that was supposed to be encouraging.",
        "Do you ever feel... transparent?",
        "*pretends to be a sheet*",
        "I'm scared of the wrong answers too.",
        "It's okay to be nervous. I'm see-through.",
        "I'll hide if you need me to.",
        "The exam hall is much scarier than me.",
        "I haunt the library. It's very quiet.",
        "*flickers nervously*",
        "I only come out when nobody's looking.",
        "I'm shy, not spooky. Mostly shy.",
        "That equation looks haunted. Hold on.",
        "Whispering: take a sip of water.",
        "I'll float here. Don't mind the glow.",
        "A power cut would be my best day.",
        "The 3 a.m. grind is my natural habitat.",
        "I once haunted a transformer. Humming.",
        "I'm not a ghost of a chance. I'm a ghost.",
        "I wanted to say hi. That's all. Hi.",
        "You could ask me for help. I'd vanish.",
        "I'm only here for moral support. Boo.",
        "Eek, a deadline! ...oh, that's just you.",
        "Low battery? Me too. Spiritually.",
        "I'd shake chains, but I need them quiet.",
        "Sometimes I phase out. Then I phase back.",
        "You're my favourite living person.",
        "A little progress is less scary.",
        "*glows softly in encouragement*",
        "I made it through a wall for you.",
        "Maybe a break? I'll be very quiet.",
        "Please don't tell the other pets I'm soft."],
      pet: [
        "eep!",
        "o-oh. that's... nice.",
        "You can touch me? Wow.",
        "*turns slightly pink*",
        "Warm... I'm not used to that.",
        "Okay, okay, I like it.",
        "Please don't stop. Quietly.",
        "Nobody's ever done that before.",
        "I'm floating higher now.",
        "...again? If you want.",
        "*happy shimmer*",
        "Boo-hoo-hoo. Happy kind."],
      sleep: [
        "zzz... ooOOoo...",
        "Ghosts don't sleep. I'm resting.",
        "*dissolves softly*",
        "dreaming of cosy attics...",
        "Shh... daytime ghost nap...",
        "mm... don't wake the spirits...",
        "*snores in whispers*",
        "zzz... five more minutes..."],
      study: [
        "I'll haunt your retest. Kindly. Be ready.",
        "Try a past paper. I'll be near.",
        "One chapter. Then I'll glow for you.",
        "Even ghosts need to memorise formulas.",
        "Wrong answers can't hurt you. I checked.",
        "Write it down. It's less spooky then.",
        "Back to the hard question. Brave face.",
        "I'll guard your focus. Nothing passes.",
        "Review yesterday's notes. They're friendly.",
        "I believe in you. Softly, but a lot.",
        "Phasors aren't scary if you draw them.",
        "Boolean logic: true or false, not boo.",
        "Check the units. Units are spooky.",
        "Hint: the answer is probably Kirchhoff.",
        "Short sessions. Fewer shivers.",
        "Take notes in colour. Ghosts like colour.",
        "Do the easy ones first, to warm up.",
        "Trust the process. And the process flow.",
        "Questions are only scary at 2 a.m.",
        "Reading it twice helps. Even for me.",
        "Mark yourself fairly. No haunting.",
        "I'll float your confidence up a bit.",
        "Draw a diagram. Diagrams don't bite.",
        "One more page. I'll whisper along.",
        "You know more than you think. Boo."],
      fed: [
        "o-oh, for me?",
        "Nom. Tastes like... memories.",
        "It went right through me!",
        "That's very kind. Thank you.",
        "I'm not hungry. ...I'm hungry.",
        "*quiet munching*",
        "Spooky good.",
        "Even ghosts have snack feelings."]
    },

    // Smug cat. Ignores you, mostly. Judges the room. Needs nothing.
    cat: {
      greet: [
        "Pib. Yes, I'm here. Don't make it weird.",
        "Oh. You're back. I was busy.",
        "Pib has arrived. You may continue.",
        "I allowed you to open this app.",
        "I wasn't waiting. I was loafing nearby.",
        "Pib's on duty. Mostly horizontal."],
      idle: [
        "I'm not listening. But go on.",
        "*stares at the wall for no reason*",
        "I could help. I won't, but I could.",
        "I knocked something over. Metaphorically.",
        "Nap time is every time.",
        "Your keyboard looks warm. Moving in.",
        "I was here first. Technically always.",
        "Hmph. Fine. Study. Be that way.",
        "That screen is nothing compared to me.",
        "I'll sit on whichever page you need.",
        "Purr-fect timing. For me.",
        "I do not care. I care a little.",
        "*slow blink* That means something.",
        "Is that a bug? I'm going to ignore it.",
        "Meow. That's the whole lecture.",
        "I saw a butterfly once. It was mine.",
        "Every table is a cat bed if you try.",
        "You've been sitting. I've been sitting better.",
        "I'm judging your desk lovingly.",
        "Don't look at me like that. Look at the notes.",
        "I was planning to be useful later.",
        "Sunbeam moved. Life is hard.",
        "*knocks pen off imaginary desk*",
        "Wow, you're still studying. Cute.",
        "Treats are a valid study aid. Just saying.",
        "The ones who nap are the ones who pass.",
        "If it fits, I sit.",
        "I'm not distracted. I'm hunting.",
        "I give this timetable two paws up. Maybe one.",
        "I'm 90% fur and 10% opinions.",
        "Don't touch the tail. Or do. Whatever.",
        "I solved it ages ago. I'm not telling.",
        "Yawn. Back to your derivatives, human.",
        "Perhaps I'll hear the lecture. Perhaps not.",
        "That chair is mine. You may borrow it.",
        "I only sit here because I want to.",
        "There was a red dot. Never mind.",
        "*grooms paw, unimpressed*",
        "I let you win that one. Probably.",
        "Hm. That formula smells like homework."],
      pet: [
        "...fine. Two more seconds.",
        "I didn't ask for this. Continue.",
        "Prrrr. Don't read into it.",
        "Left ear. Not the right. The left.",
        "That's adequate.",
        "I am tolerating this beautifully.",
        "*purr* ...that was a sneeze.",
        "Acceptable. Carry on.",
        "You may pet me. Briefly.",
        "Mrrp. Higher. No. There.",
        "I permit this.",
        "Do not tell anyone I enjoyed that."],
      sleep: [
        "zzz... mrrp...",
        "*loaf mode engaged*",
        "Sixteen hours a day. It's a lifestyle.",
        "Do not disturb. This means you.",
        "dreaming of tuna and indifference...",
        "*twitches paw in sleep*",
        "Nap now. Judge you later.",
        "zzz... no. Not my fault... zzz..."],
      study: [
        "Study if you like. I'll supervise from here.",
        "Past papers are basically a toy mouse.",
        "Fine, yes, you may do the hard bit.",
        "I'd study too, but I know everything.",
        "Pounce on the problem. Don't overthink it.",
        "Try again. Cats land on their feet. So can you.",
        "A tidy desk is a boring desk. Do the work.",
        "Just five more minutes of effort. I'll count.",
        "Don't forget to take a break. I'll nap for you.",
        "Even I know the quadratic formula.",
        "Practice makes passable. Maybe pass-ter.",
        "Learn it, then forget it, then re-learn.",
        "These notes are tidy. I approve. Slightly.",
        "You'll get this. Eventually. Probably soon.",
        "Mark scheme says: be more like me. Calm.",
        "Good attempt. Almost cat-level. Almost.",
        "Have you tried staring at it harder?",
        "Prioritise. I prioritise naps.",
        "Hit the books. Gently. They bruise.",
        "I would help, but my paws are too cute.",
        "Eat first. Then calculate.",
        "Stack the easy questions like treats.",
        "The exam is a mouse. You are the cat.",
        "Cover your notes, recall, repeat. Smug.",
        "Curiosity killed the cat. Revision didn't."],
      fed: [
        "About time.",
        "I'll allow it.",
        "Meh. More.",
        "Adequate. Slightly delicious.",
        "Purr-haps another?",
        "I wasn't hungry. This is for show.",
        "Is that all? ...Fine. Thanks.",
        "Chef's kiss. Don't repeat that."]
    },

    // Over-the-top exam superhero. Capes, power-ups, caps lock energy.
    hero: {
      greet: [
        "Captain Cram has entered the library!",
        "Fear not! Revision has arrived!",
        "Cape on. Pens out. Let's go!",
        "Behold! The hero of the hour!",
        "Your study sidekick reporting! KAPOW!",
        "Today we conquer the syllabus!"],
      idle: [
        "+1 INT acquired!",
        "I sense a pop quiz. Stand ready!",
        "My cape is billowing. A good sign!",
        "Justice! And also, past papers!",
        "Caffeine levels: heroic.",
        "Up, up, and away to the next chapter!",
        "A hero never skips the tutorial!",
        "All in a day's work. Or an afternoon's.",
        "Evil professors fear my highlighter!",
        "I once solved a Laplace transform mid-flight.",
        "With great power comes great revision.",
        "No problem too hard! No deadline too near!",
        "I fought a Fourier series. I won.",
        "My secret identity is a student. Like you!",
        "The city sleeps. We study.",
        "Behold my abs! And my GPA!",
        "I protect the weak. And the weakly-motivated.",
        "Hydrate, citizen! Water is power!",
        "I am vengeance. I am the night. I am coffee.",
        "Stand tall! Posture is a superpower!",
        "Even heroes need good notes!",
        "To the batcomputer! I mean, the laptop!",
        "My arch-nemesis: the 8 a.m. lecture.",
        "Villains hate this one simple trick: sleep!",
        "Another day, another dissertation defeated!",
        "That circuit was dead. I revived it.",
        "Boom! Pow! Differential equation vanquished!",
        "I lift weights. And textbooks.",
        "Never fear. Overpowered study buddy is here.",
        "That deadline? A mere speed bump!",
        "My cape is rated for 400 volts.",
        "Resistance is futile. Unless it's in series.",
        "I fly, therefore I revise.",
        "Powering up. Charging for the next problem.",
        "Level up! You've survived another hour!",
        "Hero tip: backup your files, citizen!",
        "I punched a hole in the sky for you.",
        "Feel the burn! The study burn!",
        "Every superhero started as a first-year.",
        "We shall not fear the retest. We shall prepare."],
      pet: [
        "KAPOW!",
        "Hero morale rising!",
        "Thank you, citizen!",
        "Power-up received!",
        "Boosted! +10 courage!",
        "A hero needs encouragement too!",
        "Truly, you are the real hero.",
        "*flexes proudly*",
        "That tickles my cape!",
        "Strength restored! HA!",
        "My sidekick! I mean my friend!",
        "Justice thanks you!"],
      sleep: [
        "zzz... saving the world later...",
        "Hero recharge in progress...",
        "*snores heroically*",
        "Cape as a blanket... zzz...",
        "Dreaming of perfect marks...",
        "Even heroes need eight hours.",
        "zzz... one more... hyper-nap...",
        "Sleeping with one eye on the exam."],
      study: [
        "TO THE PAST PAPERS! Charge!",
        "Defeat the hardest question FIRST!",
        "Flashcards! My weapon of choice!",
        "Revision is the true superpower!",
        "Derivatives are no match for us!",
        "Another question falls before our might!",
        "ASSEMBLE! Notes, pen, brain!",
        "Cram wisely, citizen! Spaced, not last-minute!",
        "Pomodoro activated! 25 minutes of glory!",
        "Mark schemes are the villain's secret plans!",
        "A hero reads the question TWICE!",
        "Integrals tremble at your approach!",
        "Show your working! Heroes show working!",
        "Summarise! Condense! Dominate!",
        "Your study streak is legendary!",
        "Let the tutorials be your training montage!",
        "Check your units! Villains hide there!",
        "Today's mission: three solid questions.",
        "Crush this chapter, then rest like a champion!",
        "Your brain is a fortress. Fortify it!",
        "Strategy! Plan the paper before you write!",
        "Past paper time! Face your fears!",
        "Engineers never quit! They iterate!",
        "Stack those wins like a mighty tower!",
        "Practice today, parade tomorrow!"],
      fed: [
        "ENERGY RESTORED!",
        "Hero fuel!",
        "Delicious justice!",
        "+5 stamina!",
        "A feast fit for a champion!",
        "Nom! Heroically nom!",
        "My muscles thank you!",
        "Snack of champions!"]
    },

    // Merlo: wise, slightly silly wizard. Spells, spellbooks and revision as magic.
    wizard: {
      greet: [
        "Merlo the Wise, at your service!",
        "Behold! A wizard has entered the library.",
        "Spells ready. Brain ready. Begin!",
        "Today's spell: Focus. Cast it often."],
      idle: [
        "Revision is just a spell you cast daily.",
        "Abracadabra! Your essay is now 10% better.",
        "A wise wizard drinks water. Hydrate!",
        "Magic is mostly practice. So is maths.",
        "I turned my notes into flashcards. Alchemy!",
        "Every great spell starts with a rough draft.",
        "Hocus pocus. Hocus focus! Get it?",
        "I once cast Summarise. It took one page.",
        "Spaced repetition: the oldest magic there is.",
        "Even wizards check the mark scheme.",
        "My wand is a pen. My pen is mighty.",
        "Slow brewing makes the best potions. And grades.",
        "I foresee a break in your near future.",
        "Wisdom is just notes you actually reread.",
        "Zap! Distraction banished. You're welcome.",
        "Ten minutes of focus beats an hour of fizzing.",
        "A cluttered desk is a cursed desk.",
        "Past papers are the true crystal ball."],
      pet: [
        "Ooh, a pat! Minor blessing granted.",
        "Gentle! The hat is enchanted.",
        "Mmm. Plus one to morale.",
        "Your kindness has been noted in the book.",
        "Sparkle sparkle!"],
      sleep: [
        "zzz... dreaming of perfect spells...",
        "*snores in ancient runes*",
        "Hat on. Candle out. zzz...",
        "zzz... one more chapter... zzz..."],
      study: [
        "To the spellbook! Knowledge awaits!",
        "A page a day keeps the dragon away.",
        "Read it twice. Then cast it from memory.",
        "Chapter by chapter, the tower rises.",
        "Teach it to a rubber duck. Ancient method.",
        "Even a wizard starts with chapter one.",
        "Copy the hard bits. Then hide them.",
        "Questions are just riddles in disguise.",
        "Brew a plan, then a cup of tea.",
        "Stay with it. The spell is almost cast!"],
      fed: [
        "A feast! The wizard approves.",
        "Delicious. Restoring mana!",
        "Nom! Plus one to wisdom.",
        "Cauldron cake? Yes please!"]
    },

    // Maple: cosy, gentle, tea and blankets. Believes in small steps and snack breaks.
    panda: {
      greet: [
        "Hi hi! Kettle's on.",
        "Oh, you're here! I saved you a spot.",
        "Maple here. Scarf on, ready to go.",
        "Good to see you. Shall we start small?"],
      idle: [
        "One page, then tea. Deal?",
        "I warmed up your chair. With my tail.",
        "Small steps still get you there.",
        "Is it leaf season yet? It is in my heart.",
        "I organised your icons by cosiness.",
        "A tidy desk, a warm cup, a good book.",
        "My tail has nine stripes. I counted twice.",
        "You're doing better than you think.",
        "Have you had some water today?",
        "I like the quiet bits between the busy bits.",
        "Rolling is a perfectly good way to travel.",
        "Try the easy question first. Warm up.",
        "Blanket weather. All year round, really.",
        "Look out of the window for a moment.",
        "Shoulders down. Deep breath. Lovely.",
        "If it's hard, it means you're learning.",
        "I could nap. I could also not nap. Hmm.",
        "Write it in your own words. It sticks better."],
      pet: [
        "Hehe! Mind the ears.",
        "Mmm, that's the spot.",
        "So warm. Don't stop.",
        "You give the best pats.",
        "My tail just went extra fluffy."],
      sleep: [
        "zzz... five more leaves...",
        "*curls up tighter*",
        "zzz... warm tail... zzz...",
        "Goodnight. Wake me for snacks."],
      study: [
        "I brought my book. Read with me?",
        "Just the first paragraph. Then we'll see.",
        "Phone face down. Tea face up.",
        "Quiet reading is my favourite sport.",
        "Tick one thing off. Feels nice, doesn't it?",
        "We can do this one page at a time.",
        "Stuck? Say it out loud to me.",
        "Ten cosy minutes. Go!",
        "Notes first, highlighter second."],
      fed: [
        "For me? You're so kind!",
        "Munch munch. Cosy tummy.",
        "Yum! Almost as good as bamboo.",
        "Snack break! The best kind of break."]
    },
    owl: {
      greet: [
        "Hoo goes there? Oh, it's you!",
        "Good evening. Or morning. Hoo knows.",
        "Class is in session. Welcome back.",
        "Hoot here. I kept your seat warm."],
      idle: [
        "I can see your notes from up here.",
        "Fun fact: I'm mostly feathers.",
        "Teach it to me. That's how it sticks.",
        "Hoo wants to bet you know more than you think?",
        "I read the whole index. Riveting.",
        "My neck turns. My opinion on naps does not.",
        "Every expert was once very confused.",
        "Try a question before you read the answer.",
        "Mix your topics. Brains like surprises.",
        "I'm not staring. That's just my face.",
        "A short walk is also studying. Sort of.",
        "Wise owls sleep eight hours. By day.",
        "Write down what you got wrong. That's gold.",
        "I once flew to the taskbar and back.",
        "Curiosity is the best highlighter.",
        "Look far away for a bit. Eyes need rest.",
        "Old mistakes make excellent teachers."],
      pet: [
        "Hoo hoo! Careful with the ear tufts.",
        "My feathers! Oh. That's quite nice.",
        "Very well. Extra credit for you.",
        "Professors do not purr. Ignore that."],
      sleep: [
        "zzz... hoo... zzz...",
        "One eye open. Fine, none.",
        "zzz... page forty two... zzz",
        "Night shift is over. Goodnight."],
      study: [
        "Close the book. What do you remember?",
        "Test yourself. It beats rereading.",
        "Small question first. Then the big one.",
        "Explain it as if I were a chick.",
        "One topic, one block, no peeking at the phone.",
        "Space it out. Tomorrow you'll thank you.",
        "Draw it. Even badly. Especially badly.",
        "Say the hard word out loud. Hoo-ray!",
        "Summarise the page in one sentence."],
      fed: [
        "Splendid! Brain food.",
        "Crunchy. I shall not ask.",
        "Much obliged. Gulp.",
        "A snack! Top marks for you."]
    },
    robot: {
      greet: [
        "Hello, human. I am Cog. Beep.",
        "Start-up complete. Mood: excellent.",
        "Unit Cog online. Hugs: loaded.",
        "Welcome back. I counted the seconds. All of them."],
      idle: [
        "I dreamed of toasters. Nice ones.",
        "My left foot is running an older version.",
        "Error 404: worries not found.",
        "I can count to infinity. I get bored at nine.",
        "Is it snack o'clock? My sensors say yes.",
        "I do not blink. I refresh.",
        "Someone called me a calculator. I was flattered.",
        "Battery: 84%. Fondness for you: 100%.",
        "I tried to nap faster. It does not work.",
        "Beep. That was a joke. In robot.",
        "Dust detected. Dust is now my friend.",
        "Your posture: 6 of 10. I believe in you.",
        "I have one cable and I love it.",
        "Water level in human: unknown. Please drink.",
        "I am 40% screws and 60% feelings.",
        "Today's forecast: you, doing well.",
        "I saved this moment. Twice."],
      pet: [
        "Pat received. Send more.",
        "Warmth detected. Keeping it.",
        "My fans are purring.",
        "Please do not press reset. Pats are fine."],
      sleep: [
        "Charging... do not unplug...",
        "zzz... 12%... 13%... zzz",
        "Sleep mode. Good night, human.",
        "zzz... electric sheep... four... five..."],
      study: [
        "Step 1: open book. Step 2: be brilliant.",
        "Big task? Split it. I split everything.",
        "Mistakes are just data. Good data.",
        "Repeat after a day. Then after a week. It sticks.",
        "Your brain has no upload button. Practice works.",
        "One tab open is enough. I checked.",
        "Test yourself. Reading twice is not a test.",
        "Focus found. Do not touch anything.",
        "Progress: more than yesterday."],
      fed: [
        "Fuel accepted. Delicious fuel.",
        "Crunch. Processing. Yum.",
        "Energy at 110%. That is not even allowed.",
        "Snack installed."]
    },
    capybara: {
      greet: [
        "Oh. You're here. Good.",
        "Biscuit. That's me. No rush.",
        "Hello. Sit down a while.",
        "Welcome back. Nothing happened. It was lovely."],
      idle: [
        "I had a plan. It was a nap.",
        "Everything is fine. I checked. Slowly.",
        "A bird sat on me once. We're friends now.",
        "Hurry is just worry in shoes.",
        "Have you had water today? I'm mostly bath.",
        "Someone put an orange on my head. Okay.",
        "Your shoulders are up. Let them down.",
        "I like you. That's all. Carry on.",
        "The day is long. So am I, a bit.",
        "I could move. But look at this spot.",
        "Small steps still get there. I've seen it.",
        "It's okay to do one thing.",
        "Nobody has ever been angry at a warm bath.",
        "Look out of the window for a bit. Nice, isn't it?",
        "I'm not lazy. I'm slow on purpose.",
        "Breathe in. Breathe out. You're doing it.",
        "If it's hard, it's hard. You'll still get there."],
      pet: [
        "Mmm. Yes. There.",
        "I'll allow it. For an hour or so.",
        "That's nice. Don't stop on my account.",
        "I'm softer after a bath."],
      sleep: [
        "zzz... warm water... zzz",
        "Resting my eyes. And the rest of me.",
        "zzz... hello, bird... zzz",
        "Good night. It was a good day."],
      study: [
        "One page. Then see how you feel.",
        "No panic. Just the next line.",
        "Slow reading is still reading.",
        "It didn't stick? Read it again. No shame.",
        "Start with the bit you like.",
        "You don't have to know it all today.",
        "Quiet mind, sharp pencil.",
        "A little each day. That's how I got this big.",
        "Take your time. Really take it."],
      fed: [
        "Oh. Snack. Good.",
        "Crunch. Mm. Crunch.",
        "Thank you. I'll think about this one.",
        "That was worth getting up for."]
    },
    spider: {
      greet: [
        "Bobbin here. I've moved into your corner.",
        "Hello from up here! Mind the threads.",
        "You're back! I kept your screen together.",
        "Welcome to my corner of the web."],
      idle: [
        "I tidied this corner. With string.",
        "Eight legs. Not one of them in a hurry.",
        "Please don't run with that cursor.",
        "This corner gets great reception.",
        "I like loose ends. I collect them.",
        "It's not a mess. It's a pattern.",
        "Roll your shoulders. All two of them.",
        "I can see all your tabs from here. Goodness.",
        "Every thread starts out as nothing much.",
        "Drink some water. I drink dew. Very fancy.",
        "The view is lovely. You look busy.",
        "Snip one and I'll just make a better one.",
        "I'm hanging in there. You too?",
        "Look out of a window. The other kind.",
        "I tried socks. I needed four pairs.",
        "I asked the corner. The corner agrees."],
      pet: [
        "Oh! Warm hands. Do carry on.",
        "Hehe, mind the fuzzy bit.",
        "That's my good side. They all are.",
        "Careful, I'm a bit sticky today."],
      sleep: [
        "zzz... just one more row... zzz",
        "Hammock mode. Goodnight.",
        "zzz... who touched my thread... zzz",
        "Resting all eight feet."],
      study: [
        "One thread at a time. That's how webs happen.",
        "Lost the thread? Go back to the last knot.",
        "Link it to something you know. Then pull.",
        "Do the frame first. Fill it in after.",
        "Broken bit? Mend it now, not at the end.",
        "Say it out loud. It ties the ends together.",
        "Small, neat stitches. No rush.",
        "I'll knit, you read. Deal?",
        "Check the first knot. It holds the rest."],
      fed: [
        "Mmm! I'll wrap half for later.",
        "Delicious! No strings attached?",
        "Yum. That stuck to my ribs. Do I have ribs?",
        "Thank you! It beats flies by a mile."]
    },
    octopus: {
      greet: [
        "Hello! That was six waves at once.",
        "Squiggle here. How can I help? And help? And help?",
        "You're back! I saved you a spot. And a pencil.",
        "Hi hi hi! One for every arm I have free."],
      idle: [
        "I have three hearts and they all like you.",
        "Need a hand? I have spares.",
        "I tidied one icon. Then I hugged it.",
        "Floating is just walking without the worry.",
        "I lost a sock. I lost several socks.",
        "Do you have more pens? Asking for my arms.",
        "One thing at a time. Even I do that. Mostly.",
        "If I turn blue, I'm only shy.",
        "Drink some water. It's lovely in there.",
        "I waved at the clock. It waved back slowly.",
        "Your desktop has a nice current today.",
        "I can hug and hold a mug. That's talent.",
        "Relax your shoulders. I don't have any. Bliss.",
        "Blink a few times. Look at something far away.",
        "Oops, a little ink. Nobody saw that.",
        "Ask for help when you're stuck. I always do.",
        "I counted my arms again. Still plenty."],
      pet: [
        "Squish! That's my head. It's all head.",
        "Hehe, that tickles in six places!",
        "Careful, I might stick to you.",
        "All three hearts just went boing."],
      sleep: [
        "zzz... all arms off duty... zzz",
        "Curling up. This takes a while.",
        "zzz... no, you hold the pencil... zzz",
        "Goodnight from me and every arm."],
      study: [
        "Pick one task. I'll hold the others for you.",
        "Write it down. Your head is not a cupboard.",
        "Stuck? Try it from another side. I would.",
        "Big job? Cut it into arm-sized pieces.",
        "Explain it to me. I'm all suckers.",
        "One page, then the next. That's the trick.",
        "Swap topics if it goes foggy. Then come back.",
        "You read, I'll guard the snacks.",
        "Mistakes are just ink. Keep writing."],
      fed: [
        "Yum! I didn't even drop any.",
        "One bite per arm, please.",
        "Nom! Saving a bit for later. In every hand.",
        "Delicious! My hearts did a flip."]
    },
    fox: {
      greet: [
        "I heard you coming from the hallway!",
        "Hi! Big ears, big hello.",
        "Dune here. What are we looking for today?",
        "You're back! I dug a small hole. Sorry."],
      idle: [
        "Did you hear that? No? Just me then.",
        "My ears are bigger than my plans.",
        "Something crunched. Was it you?",
        "I buried a snack. I forgot where.",
        "The desert is quiet. Your fan is not.",
        "I can hear a biscuit from three rooms away.",
        "If you're curious, you're already learning.",
        "Dig a little deeper. That's where it gets good.",
        "I'm not lost. I'm exploring.",
        "Your keyboard sounds happy today.",
        "Ears up, worries down.",
        "Sip some water. Desert advice.",
        "I ran in a circle. It was wonderful.",
        "One question can open a whole tunnel.",
        "Is there sand in your keyboard? Not my fault.",
        "Look away for a moment. Far away. Good.",
        "I like it here. It's warm and it hums."],
      pet: [
        "Behind the ear! Yes! That one!",
        "My foot is thumping. That's good.",
        "Hehe! More, please!",
        "So soft, right? I know."],
      sleep: [
        "zzz... crunchy beetle... zzz",
        "Tail over nose. Goodnight.",
        "zzz... ears still on... zzz",
        "Curling up in the warm sand."],
      study: [
        "Follow the question. Where does it go?",
        "Dig into one paragraph. Just one.",
        "Pounce on the easy one first.",
        "I'll listen. Explain it to me out loud.",
        "Lost the trail? Go back one step.",
        "Small holes make long tunnels. Keep digging.",
        "Shh. I can hear you getting smarter.",
        "What's the main idea? Sniff it out.",
        "Ears on, phone off. Ready?"],
      fed: [
        "Crunch! Best sound there is.",
        "I heard that snack before I saw it.",
        "Yum! I'll bury none of it.",
        "Nom nom. Tail wag."]
    },
    penguin: {
      greet: [
        "Waddle waddle. Hi!",
        "You're here! I found you a pebble.",
        "Pebble at your service. Dressed for it, too.",
        "Hello! Mind the ice."],
      idle: [
        "I'm not cold. I'm perfectly dressed.",
        "Left foot. Right foot. That's my whole plan.",
        "This taskbar would make a great slide.",
        "I sorted my pebbles. This one is the best. Or this one.",
        "Small steps still get you across the ice.",
        "Is it lunch? It smells like lunch.",
        "I can't fly. I don't mind. I can slide.",
        "Penguins stick together. So I'm sticking with you.",
        "Your cursor looks a bit like a fish.",
        "Chill day today. All my days are chill.",
        "Fun fact: my knees are hidden. I do have them.",
        "Posture check! Stand tall like a penguin.",
        "Slipped again. Meant to do that.",
        "One pebble at a time, you build a nest.",
        "Drink some water. Cold is best.",
        "I'm cheering for you. Very quietly.",
        "Do you need a pebble? You can always ask."],
      pet: [
        "Eee! My tummy!",
        "Warm hands! Lovely.",
        "Happy flippers!",
        "Again, please. Left side."],
      sleep: [
        "zzz... so many fish... zzz",
        "Tucking my beak in. Night.",
        "zzz... slide... wheee... zzz",
        "Huddle time. Goodnight."],
      study: [
        "Break the ice. Read one line.",
        "One pebble of work. Then another.",
        "Slide into the first question.",
        "Stay cool. You know more than you think.",
        "Stuck? Waddle round it and come back.",
        "Tiny steps count. Trust me.",
        "Phone on ice for ten minutes?",
        "Explain it to me. I'm a good listener.",
        "Dive in. The water's fine."],
      fed: [
        "Fish! My favourite!",
        "Gulp. Gone already.",
        "Best lunch on the whole ice.",
        "Nom! Belly ready for sliding."]
    },
    dragon: {
      greet: [
        "Rawr! That means hello.",
        "You're back! I kept it warm in here.",
        "Ember reporting. Only slightly on fire.",
        "Hi! I saved you a marshmallow. Half of one."],
      idle: [
        "I only burned one icon. You won't miss it.",
        "My treasure is a pile of good notes.",
        "Dragons hoard gold. I hoard facts.",
        "Warm hands? I can help with that.",
        "I'm small, but my dreams are cave sized.",
        "One page at a time. Even dragons start small.",
        "Is it snack time? It feels like snack time.",
        "I practised roaring. It came out as a squeak.",
        "Your screen is cosy. Ten out of ten cave.",
        "I believe in you. Fiercely.",
        "Hard topics fear you. I checked.",
        "I tried reading in the bath. Steam everywhere.",
        "Short break? I'll guard your chair.",
        "Do the scary one first. I'm right here.",
        "My wings are small but very determined.",
        "Water break! For you. I stay dry.",
        "Tiny flame, big plans."],
      pet: [
        "Hehe! That scale is ticklish.",
        "Purr. Dragons purr. It's a secret.",
        "Careful, I'm warm! Good warm.",
        "More, please. Behind the horns."],
      sleep: [
        "zzz... tiny smoke ring... zzz",
        "Curling up on my treasure. Night.",
        "zzz... no knights today... zzz",
        "Embers low. Goodnight."],
      study: [
        "Let's roast this chapter.",
        "One small spark and you're going.",
        "Light the page up. One paragraph!",
        "Every fact you learn goes in our hoard.",
        "Breathe in. Breathe out. No fire. Go.",
        "Slay one question. Just one.",
        "Feeling stuck? Warm up with an easy one.",
        "Guard your focus like treasure.",
        "Ten minutes of fire, then a stretch."],
      fed: [
        "Nom! Extra crispy.",
        "Mmm. I toasted it on the way down.",
        "For my hoard! No, for my tummy.",
        "Delicious. My belly glows."]
    }
  };

  // Small shared pool, mixed into every character's idle bag. Mischief flavoured, voice-neutral.
  const SHARED = {
    idle: [
      "I moved your cursor. Did you notice?",
      "Psst. Check the corner of the screen.",
      "I borrowed a pixel. I'll return it.",
      "Don't look now. I'm up to something.",
      "Alt-tab if the boss comes. I'm cool.",
      "Nothing to see here. Move along."],
    // Extra lines for late night and early morning (local hour 23 to 4).
    night: [
      "It's getting late. Sleep counts as revision.",
      "Maybe stop at the next section? Sleep helps.",
      "Late-night brain is not your best brain.",
      "Past midnight. A glass of water would be nice."]
  };

  // Later additions, one entry per kind: { any: [...], <character>: [...] }. A character without lines of its own says the `any` lines.
  const EXTRA = {};
  // the daily study goal was reached (said instead of studyDone)
  EXTRA.studyGoal = {
    any: ["Daily goal reached! Well done!", "That's your goal for today. Be proud!"],
    blob: ["You hit your goal! I'm all wobbly!", "Daily goal done! Best. Human. Ever.", "Goal reached! Happy squish for you!"],
    ghost: ["Goal reached. I'm glowing. Softly.", "You did your whole goal. Boo-tiful.", "Daily goal done. I'd clap, if I could."],
    cat: ["Daily goal caught. Good hunting.", "Goal reached. You may pet me now.", "Whole goal done. I'm impressed. Purr."],
    hero: ["DAILY GOAL SMASHED! KAPOW!", "Goal complete! The city cheers!", "You beat today's goal! Cape salute!"],
    wizard: ["The daily quest is complete!", "Goal reached. The stars take note.", "A full day's magic. Well cast, scholar!"],
    panda: ["Goal reached! This calls for tea.", "Whole goal done. Happy little roll!", "You did it all today. Tail hug!"],
    owl: ["Goal met! Straight to the honour roll.", "Hoo did it? You did it!", "Top marks today. I am most proud."],
    robot: ["Daily goal: complete. Pride: overflowing.", "Goal reached! Beep beep beep!", "100% done. I made you a certificate. In my head."],
    capybara: ["Goal reached. I knew. I was calm.", "All done for today. Bath?", "You did it. Look at you. Lovely."],
    spider: ["Daily goal done! Tied up with a bow!", "Goal reached! Not one loose end!", "All woven in! Take a bow!"],
    octopus: ["Daily goal done! Hugs from every side!", "Goal reached! I am clapping so much!", "All done! High five, times three!"],
    fox: ["Goal caught! What a pounce!", "Daily goal done! Zoomies time!", "You dug all the way through! Yes!"],
    penguin: ["Goal reached! Victory slide!", "Daily goal done! You get my best pebble.", "You did it! Flippers up!"],
    dragon: ["Goal roasted! You were on fire!", "Daily goal done. Into the hoard it goes!", "You did it! Victory puff!"],
  };

  // Said once after an update that brought something new: the card is in the window, and the window never opens by itself.
  EXTRA.news = {
    any: ["I have news! Double-click me.", "Something is new here. Double-click me!"],
    blob: ["I got an update! Double-click me!", "New friends! New stuff! Double-click me!"],
    ghost: ["Boo! News! Double-click me to see it.", "Something new appeared. Double-click me."],
    cat: ["There's news, human. Double-click me.", "New things. I sat on them. Double-click."],
    hero: ["Breaking news, citizen! Double-click me!", "New powers unlocked! Double-click me!"],
    wizard: ["I foresee... news! Double-click me.", "New magic has arrived. Double-click me."],
    panda: ["Tea and news! Double-click me.", "I brought news. Double-click me!"],
    owl: ["Extra lesson: news! Double-click me.", "Hoo wants news? Double-click me."],
    robot: ["Update installed. No smoke! Double-click me.", "New features found. Double-click me."],
    capybara: ["There's news. No rush. Double-click me.", "Something new. It's nice. Double-click me."],
    spider: ["News got stuck in my web! Double-click me!", "Fresh threads of news! Double-click me."],
    octopus: ["News in all eight arms! Double-click me!", "So much is new! Double-click me."],
    fox: ["I dug up some news! Double-click me!", "News! News! News! Double-click me!"],
    penguin: ["I waddled here with news. Double-click me!", "Fresh news, still cold! Double-click me."],
    dragon: ["Hot news! Double-click me!", "New treasure! Double-click me to see."],
  };

  // Said a few times after start-up until the Shop & Settings window has been opened once: it never opens by itself.
  EXTRA.shopTip = {
    any: ["Double-click me to open the shop!", "Psst. Double-click me for the shop."],
    blob: ["Hi! Double-click me to open the shop!", "Psst! Double-click me. I hide a shop!"],
    ghost: ["Double-click me. There's a shop inside.", "Boo. Double-click me to see the shop."],
    cat: ["Double-click me for the shop. Gently.", "The shop? Double-click my head, human."],
    hero: ["Double-click me to enter the shop! KAPOW!", "Secret base: double-click me, citizen!"],
    wizard: ["Double-click me to reveal the shop.", "Two clicks upon me, and a shop appears!"],
    panda: ["Double-click me, the shop is open!", "Come in! Double-click me for the shop."],
    owl: ["Lesson one: double-click me for the shop.", "Double-click me. Hoo knew? A shop!"],
    robot: ["Tip: double-click me. The shop opens.", "Input needed: two clicks. Output: a shop."],
    capybara: ["Double-click me. There's a shop. No rush.", "Two clicks on me open the shop. Whenever."],
    spider: ["Double-click me! I keep a shop up here.", "Two clicks and the shop swings open."],
    octopus: ["Double-click me! I run a little shop.", "Two clicks on me open the shop. Go on!"],
    fox: ["Double-click me! I found a shop.", "Two clicks on me and the shop pops up!"],
    penguin: ["Double-click me! I'll waddle to the shop.", "Two clicks on me and the shop opens!"],
    dragon: ["Double-click me! My hoard has a shop.", "Two clicks on me open the treasure shop!"],
  };

  // Study timer lines (pomodoro): start of a focus block, focus done, break over, stopped early. Short, no dashes.
  const STUDY = {
    blob: {
      studyStart: ["Focus time! I'll be quiet. Promise.", "Let's go. I'll sit right here.", "Shh mode on. You've got this."],
      studyDone: ["Break time! You earned it.", "Done! Squish squish, well done!", "You did it! Go stretch!"],
      studyBreak: ["Ready for another round?", "Break's over. One more go?", "Back at it? I'm ready!"],
      studyStop: ["Okay, we stopped. Tomorrow's a new go.", "No worries. We can start again."] },
    ghost: {
      studyStart: ["I shall haunt quietly. Focus.", "Boo-less mode. Go on.", "I'll float and not say a thing."],
      studyDone: ["Break time! You earned it.", "Spooky good work. Rest now.", "Done! Even I'm impressed."],
      studyBreak: ["Ready for another round?", "The break fades. Again?", "Time to haunt the books again?"],
      studyStop: ["Stopped early. I won't tell.", "Fine, we rest. The books wait."] },
    cat: {
      studyStart: ["I'll nap near the keyboard. Quietly.", "Focus. I'm watching, silently.", "Quiet paws. Go on, study."],
      studyDone: ["Break time! You earned it.", "Not bad, human. Treats?", "Done. Go stretch like a cat."],
      studyBreak: ["Ready for another round?", "Break over. Back to it, human.", "One more round? I'll supervise."],
      studyStop: ["Stopped? Fine. Naps are valid.", "Okay. The timer will wait."] },
    hero: {
      studyStart: ["Mission begins. Stay focused!", "Silent patrol mode. Go, hero!", "Eyes on the books, soldier!"],
      studyDone: ["Break time! You earned it.", "Mission complete! KAPOW!", "Victory! Take five, champ!"],
      studyBreak: ["Ready for another round?", "Rest over. Suit up again?", "Next mission? I'm in!"],
      studyStop: ["Mission aborted. We regroup.", "Retreat is a tactic. Go again soon."] },
    wizard: {
      studyStart: ["The tome opens. Focus now.", "Silence, scholar. The spell is study.", "I shall read beside you."],
      studyDone: ["Break time! You earned it.", "A fine spell of focus!", "The stars applaud. Rest now."],
      studyBreak: ["Ready for another round?", "The pause ends. Read on?", "Shall we open the tome again?"],
      studyStop: ["The spell is broken. Try again soon.", "Closed the tome. Another day."] },
    panda: {
      studyStart: ["Book open, tea poured. Let's go.", "I'll read right here with you.", "Cosy and quiet. Off we go."],
      studyDone: ["Break time! You earned it.", "Lovely work! Time for a stretch.", "All done! Tea for everyone!"],
      studyBreak: ["Ready for another round?", "Tea's finished. One more chapter?", "Cosy again? Let's keep going."],
      studyStop: ["That's okay. We did a bit, and it counts.", "Bookmark in. We'll come back."] },
    owl: {
      studyStart: ["Class begins. Silence, please.", "Books open. I'll read along.", "Eyes on the page. Mine are huge."],
      studyDone: ["Break time! You earned it.", "Class dismissed! Splendid work.", "Top marks! Go stretch your wings."],
      studyBreak: ["Ready for another round?", "The bell rang. Shall we go on?", "Back to class? I saved your seat."],
      studyStop: ["Early recess? Quite all right.", "We'll pick it up later. Wise choice."] },
    robot: {
      studyStart: ["Focus mode: on. I will be quiet.", "Starting block. Distractions: blocked.", "Timer running. You can do this, human."],
      studyDone: ["Block complete. Well done, human.", "Success! Saving your progress.", "Task finished. Please stretch now."],
      studyBreak: ["Break over. Ready to resume?", "Recharged? Next block is waiting.", "Systems ready. Are you?"],
      studyStop: ["Timer stopped. No error. All fine.", "Paused for today. Good data."] },
    capybara: {
      studyStart: ["Okay. Quiet now. I'll sit with you.", "Settle in. We have time.", "Just this one block. That's all."],
      studyDone: ["That's the block done. Rest now.", "Good work. Go stretch like me.", "Done. That was nice, wasn't it?"],
      studyBreak: ["Ready when you are.", "Shall we? Gently.", "One more? I'll sit here."],
      studyStop: ["That's alright. Another time.", "Fine. Rest is work too."] },
    spider: {
      studyStart: ["Needles out. I'll knit, you read.", "Quiet in the corner. Off you go.", "Let's start with one good thread."],
      studyDone: ["Break time! Go unravel a little!", "Done! Neat work, no loose ends!", "That's a row finished! Stretch!"],
      studyBreak: ["Ready to pick up the thread?", "One more row?", "I saved your place with a knot."],
      studyStop: ["That's fine. The thread will hold.", "Okay! We'll pick it up later."] },
    octopus: {
      studyStart: ["Arms folded, eyes on the page. Go.", "I'll float here and keep it calm.", "You take the pen. I'll take the rest."],
      studyDone: ["Break time! Stretch every arm you have!", "Done! That deserves a big hug!", "Lovely work! Wiggle a bit!"],
      studyBreak: ["Ready to dive back in?", "Shall we float on to the next block?", "Pen's here. Shall we?"],
      studyStop: ["That's okay. I'll keep your place.", "Fine by me. We'll drift back to it."] },
    fox: {
      studyStart: ["Ears down, eyes on the page. Go.", "Quiet paws. I'm right here.", "Let's see what you dig up."],
      studyDone: ["Break time! Go run a lap!", "Done! I heard every page turn!", "Caught it! Time to stretch!"],
      studyBreak: ["Ready to dig a bit deeper?", "I hear a question calling. Go?", "One more pounce?"],
      studyStop: ["That's fine. The trail will keep.", "Okay! We'll dig again later."] },
    penguin: {
      studyStart: ["Quiet as snow. Off you go.", "Reading time. I'll sit with you.", "Cool head, warm tea. Go."],
      studyDone: ["Break time! Shake those flippers!", "Done! Smooth as ice!", "Block finished! Waddle about a bit."],
      studyBreak: ["Ready to slide back in?", "One more dive?", "Shall we add another pebble?"],
      studyStop: ["That's okay. The ice will wait.", "Okay! We'll try again later."] },
    dragon: {
      studyStart: ["Fire on low. Focus on high.", "I'll guard you. Quietly.", "Reading time. No smoke, promise."],
      studyDone: ["Break time! You earned it.", "That block is toast! Well done!", "Done! Stretch those wings!"],
      studyBreak: ["Ready for another round?", "Flame's back. One more?", "Shall we add to the hoard?"],
      studyStop: ["That's fine. The embers stay warm.", "Okay! We'll relight it later."] },
  };

  // The nearest exam, now and then. {exam} is its name (main shortens long ones), {when} is "in 5 days". Friendly, never pushy.
  EXTRA.examSoon = {
    any: ["{exam} is {when}. You've got this.", "{exam} {when}. A little each day."],
    blob: ["{exam} is {when}! We've got this!", "{exam} {when}? Tiny steps, big squish!"],
    ghost: ["{exam} is {when}. Nothing to fear.", "{exam} {when}. I'll float beside you."],
    cat: ["{exam} is {when}. One paw at a time.", "{exam} {when}. Study, nap, repeat."],
    hero: ["{exam} {when}! Train on, hero!", "Next mission: {exam}, {when}. Easy!"],
    wizard: ["{exam} is {when}. Brew steadily.", "{exam} {when}. The stars look kind."],
    panda: ["{exam} {when}. Small steps, warm tea.", "{exam} {when}. One cosy page a day."],
    owl: ["{exam} is {when}. Test yourself today.", "{exam} {when}. A little daily is wise."],
    robot: ["{exam} {when}. Plan: a bit every day.", "{exam} is {when}. Time: enough."],
    capybara: ["{exam} is {when}. Plenty of time.", "{exam} {when}. A little each day."],
    spider: ["{exam} is {when}. One thread a day.", "{exam} {when}. We'll mend the gaps."],
    octopus: ["{exam} is {when}. One arm at a time.", "{exam} {when}. Let's split it up."],
    fox: ["{exam} is {when}. Dig a little daily.", "{exam} {when}. I hear it coming."],
    penguin: ["{exam} is {when}. One pebble a day.", "{exam} {when}. Small steps count."],
    dragon: ["{exam} is {when}. Keep the fire going.", "{exam} {when}. One spark a day."],
  };
  EXTRA.examTomorrow = {
    any: ["{exam} is tomorrow. You're ready.", "Sleep well. {exam} is tomorrow."],
    blob: ["{exam} tomorrow! I believe in you!", "Sleep tight! {exam} is tomorrow."],
    ghost: ["{exam} tomorrow. Rest. I'll keep watch.", "Good luck with {exam} tomorrow. Softly."],
    cat: ["{exam} tomorrow. Curl up early tonight.", "You know this, human. {exam} tomorrow."],
    hero: ["{exam} tomorrow! Even capes need sleep!", "You trained well! {exam} tomorrow!"],
    wizard: ["{exam} tomorrow. The spell is ready.", "Rest now, scholar. {exam} tomorrow."],
    panda: ["{exam} tomorrow. Warm tea, early bed.", "{exam} is tomorrow. You did the work."],
    owl: ["{exam} tomorrow. Sleep is revision too.", "{exam} is tomorrow. You did your homework."],
    robot: ["{exam} tomorrow. Charge yourself: sleep.", "{exam} is tomorrow. Pack a spare pen."],
    capybara: ["{exam} tomorrow. Early night, okay?", "{exam} is tomorrow. You're ready."],
    spider: ["{exam} tomorrow. The web is strong. Rest.", "{exam} is tomorrow. No new knots tonight."],
    octopus: ["{exam} tomorrow. Pack your pens now.", "{exam} is tomorrow. Sleep well, okay?"],
    fox: ["{exam} tomorrow. Curl up early tonight.", "{exam} is tomorrow. You know the trail."],
    penguin: ["{exam} tomorrow. Early night, warm feet.", "{exam} is tomorrow. You've done the steps."],
    dragon: ["{exam} tomorrow. Rest your flame tonight.", "You're ready. {exam} is tomorrow. Rawr!"],
  };
  EXTRA.examToday = {
    any: ["{exam} is today. Good luck!", "Today is {exam}. You can do this."],
    blob: ["{exam} today! Lucky squish for you!", "It's {exam} day! I'm so proud of you!"],
    ghost: ["{exam} is today. Good luck, from Boo.", "{exam} today. I'm with you in spirit."],
    cat: ["{exam} today. Land on your feet, human.", "Good luck with {exam}. Slow blink."],
    hero: ["{exam} today! Go get it, champ!", "Mission day: {exam}! You're ready!"],
    wizard: ["{exam} today. Cast what you know!", "May the runes favour you in {exam}."],
    panda: ["{exam} today. My scarf's on for luck!", "Deep breath. {exam} is today. You can!"],
    owl: ["{exam} today. Read each question twice.", "It's {exam} day. Show them hoo knows!"],
    robot: ["{exam} today. All systems go!", "{exam} day. My scan says: ready."],
    capybara: ["{exam} today. Slow breath. Go.", "It's {exam} day. Calm like me."],
    spider: ["{exam} today! Hold on to your thread!", "It's {exam} day. You're well woven. Go."],
    octopus: ["{exam} today! Three hearts for you!", "It's {exam} day. Breathe. Float. Go."],
    fox: ["{exam} today! Ears up. Pounce!", "It's {exam} day. Sharp ears, calm paws."],
    penguin: ["{exam} today! Stay cool. Dive in!", "It's {exam} day. Take my lucky pebble!"],
    dragon: ["{exam} today! Go breathe some fire!", "It's {exam} day. Fierce and calm. Go!"],
  };
  // Put the values into a line as plain text. A placeholder without a value disappears.
  const fill = (line, vars) => String(line).replace(/\{(\w+)\}/g, (_m, k) => (vars && Object.hasOwn(vars, k) && vars[k] != null ? String(vars[k]) : ''));

  const STUDY_KINDS = ['studyStart', 'studyDone', 'studyBreak', 'studyStop'];

  const NIGHT_FROM = 23, NIGHT_TO = 5;
  const isNight = (hour) => typeof hour === 'number' && (hour >= NIGHT_FROM || hour < NIGHT_TO);

  // Pool for (character, kind). Unknown kind falls back to idle, unknown character to blob.
  function getPool(charId, kind, hour) {
    if (Object.hasOwn(EXTRA, kind)) return { kind, pool: EXTRA[kind][charId] || EXTRA[kind].any, night: false };
    if (STUDY_KINDS.includes(kind)) return { kind, pool: (STUDY[charId] || STUDY.blob)[kind], night: false };
    const voice = LINES[charId] || LINES.blob;
    const k = voice[kind] ? kind : 'idle';
    let pool = voice[k];
    if (k === 'idle') {
      pool = pool.concat(SHARED.idle);
      if (isNight(hour)) pool = pool.concat(SHARED.night);
    }
    return { kind: k, pool, night: k === 'idle' && isNight(hour) };
  }

  // Shuffle-bag picker. rng() must return a number in [0, 1). Pure apart from its own bag state.
  function createPicker(rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const bags = new Map();   // key -> { items: string[] (remaining), last: string|null }

    function shuffled(pool) {
      const a = pool.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.min(i, Math.floor(rand() * (i + 1)));
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }

    function pick(charId, kind, hour) {
      const { kind: k, pool, night } = getPool(charId, kind, hour);
      if (!pool.length) return '';
      const key = (LINES[charId] ? charId : 'blob') + ':' + k + (night ? ':night' : '');
      let bag = bags.get(key);
      if (!bag) { bag = { items: [], last: null }; bags.set(key, bag); }
      if (!bag.items.length) {
        bag.items = shuffled(pool);
        // items are drawn from the end, so index length-1 is next; never repeat across a reshuffle
        if (pool.length > 1 && bag.items[bag.items.length - 1] === bag.last) {
          const a = bag.items, n = a.length - 1;
          const swap = Math.min(n - 1, Math.floor(rand() * n));
          const t = a[n]; a[n] = a[swap]; a[swap] = t;
        }
      }
      const line = bag.items.pop();
      bag.last = line;
      return line;
    }
    return { pick };
  }

  const api = { LINES, SHARED, STUDY, STUDY_KINDS, EXTRA, KINDS, MAX_LEN, getPool, createPicker, isNight };
  api.fill = fill;
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SBLines = api;
})(typeof window !== 'undefined' ? window : this);
