SWIM SMART - Swimming Educational Website
IB MYP 5 Personal Project (HTML, CSS and JavaScript)
=====================================================

WHAT IT IS
----------
A guided, beginner-friendly swimming course in 7 lessons:

  1. Safety and water basics  safety.html
  2. Freestyle                freestyle.html
  3. Backstroke               backstroke.html
  4. Breaststroke             breaststroke.html
  5. Butterfly                butterfly.html
  6. Compare the strokes      compare.html
  7. Final quiz               quiz.html

Plus: index.html (home), words.html (swimming words) and about.html
(about and sources).


HOW A VISIT WORKS
-----------------
1. The home page lets visitors look around first: what they will learn,
   the 7 lessons in order, how each lesson works, the four strokes and a
   safety reminder. At the very end is one button: "Start the lessons".
   (If they have already started, it says "Continue" and takes them to the
   next unfinished lesson.)
2. Each lesson opens on its title, a short description and a list of its
   parts, with a "Start the lesson" button.
3. After Start, only Part 1 is on the screen. Everything else is hidden.
   At the bottom of each part are "Back" and "Next" buttons, so the lesson
   is read in order, one part at a time.
4. The bar of numbered parts under the header always shows where you are,
   and you can click it to open any part (only that part opens).
5. After the last part (the quick check) the "next lesson" buttons appear.
Links into a lesson (for example safety.html#skill-4 from the quiz review)
open the right part straight away. Printing a lesson prints every part.


HOW TO OPEN THE WEBSITE
-----------------------
Double-click index.html. Everything works straight from the folder, including
the animated swimmers, quizzes and progress.

Videos: YouTube will not play embedded videos in a page opened straight from
a file (file://). In that case the play button opens the video on YouTube in
a new tab instead. To watch the videos inside the page, open the folder with
the VS Code "Live Server" extension (right-click index.html > Open with Live
Server), or publish the site (for example on GitHub Pages or Netlify).


FOLDER STRUCTURE
----------------
Swimming-Website/
  *.html              The 10 pages
  css/style.css       All the styling (colours are CSS variables at the top)
  js/swimmer.js       Draws and animates the swimmers (see below)
  js/site.js          Website features used on every page
  js/compare.js       The comparison table and "spot the difference"
  js/quiz.js          The final quiz
  js/glossary.js      Meanings for the dotted swimming words
  images/strokes/     Still swimmer pictures (SVG), drawn by js/swimmer.js
  images/             Logos (logo-light.png for the light theme,
                      logo-dark.png for the dark theme) and icons
  fonts/              Poppins and Inter (so the site also works offline)


HOW THE SWIMMER PICTURES ARE MADE (js/swimmer.js)
-------------------------------------------------
Every swimmer is drawn with code. Nothing is copied from other websites.
1. Each stroke is a list of key poses through one stroke cycle (body tilt
   and roll, head turn, and the direction of each arm and leg part).
2. For any moment, the code blends smoothly between the key poses.
3. This gives 3D positions for the shoulders, elbows, wrists, hips, knees
   and ankles.
4. The joints are drawn as rounded shapes from the side or from above,
   back to front, with the water surface drawn over the top.
Because all four strokes use the same body, the pictures match each other
and match the written steps. The still pictures in images/strokes/ were
saved from the same code.


FEATURES
--------
- One connected website. The header on every page has:
    Home | Safety & basics | Strokes (all four, with pictures) |
    Practise (Compare, Final quiz, Swimming words) | About
  so every page is at most two clicks away. Only one menu can be open at a
  time: opening one closes the other. The current page is marked in the
  menus. Menus work with the mouse and the keyboard (Down arrow opens,
  arrows move, Escape closes). On small screens a full menu lists all 7
  lessons with ticks for finished ones.
- The logo has a see-through background and swaps to a light-text version
  in the dark theme.
- Learning journey: 7 numbered lessons, breadcrumbs, Previous/Next lesson
  buttons, "Keep exploring" links to related lessons at the end of every
  page, and progress saved in the browser (localStorage). "Reset my
  progress" is in the footer.
- Stroke lessons have a stroke switcher at the top, so you can jump
  straight from one stroke to another.
- Every part of a stroke is taught the same way: How to do it, Why it
  matters, and Pay attention to. Swimming words are explained in plain
  English the first time they appear (and can be clicked for a pop-up).
- Technique player: play/pause, back and forward one stage, play again
  from the start, slow motion, side view or view from above, 4 stage
  buttons and a slider. Tabs for All together, Body, Arms, Legs and
  Breathing sit right next to the animation. Clicking a body part on the
  swimmer opens its tab. On the Arms and Legs tabs, a dotted line shows the
  path the hand or foot follows. On phones the animation stays at the top
  of the screen while you read the explanation underneath.
- The animation updates the same shapes on every frame instead of
  redrawing the whole picture, so it does not flicker and clicks on the
  swimmer always work. Backgrounds are plain water and air colours, and the
  body parts have no outlines, so there are no stray lines.
- Still pictures of the 4 stages (click one to show it in the player).
- Video: loads from YouTube only when you press play, with a "look out
  for" checklist.
- Practise and improve: one step at a time, or all steps at once.
- Common mistakes: what happens, "Show the fix", and "See it in the
  animation".
- Quick check: 3 questions with explanations at the end of every lesson.
- Safety advice is always in orange boxes; swimming tips in blue boxes.
- Safety and water basics (one lesson): the water safety code, a
  before-you-swim checklist, what to do in trouble, and 6 basic skills you
  can tick off. Ticks are saved.
- Compare: table with stroke highlight, one row at a time on phones, and a
  "spot the difference" tool with links to both lessons. Links such as
  compare.html?a=0&b=1 open it with two strokes already chosen.
- Final quiz: 12 questions, score by topic, review links, best score saved.
- Swimming words page with search.
- Accessibility: checked with the axe accessibility checker (no problems
  found in light or dark theme), works with a keyboard, clear focus
  outlines, respects "reduce motion", dark theme.


TESTING
-------
The site was tested in Chrome with an automated test that opens every page
and checks: all links and anchors, all images, every menu, every button
and control (player, tabs, mistakes, steps, quizzes, checklists, theme,
reset), the one-part-at-a-time lesson flow (Start, Next, Back, Lesson
start, the parts bar, links into a part, page refresh), only one menu open
at a time, the logo swap, progress saving, no JavaScript errors or
warnings, and no sideways
scrolling or too-small buttons at 320, 375, 768, 1024 and 1440 pixels wide.
Every frame of every animation (16,000 frames) was also checked for broken
shapes.


VIDEOS USED (Global Triathlon Network, YouTube)
-----------------------------------------------
Freestyle     https://www.youtube.com/watch?v=6_vXycbD2TM
Backstroke    https://www.youtube.com/watch?v=MrFt6JHii8w
Breaststroke  https://www.youtube.com/watch?v=EElzlIMjk_c
Butterfly     https://www.youtube.com/watch?v=riIyImmuB_M


REFERENCES
----------
Swim England, Tips for learning the four swimming strokes
  https://www.swimming.org/learntoswim/learning-the-four-swimming-strokes/
RLSS UK, The Water Safety Code
  https://www.rlss.org.uk/the-water-safety-code
RNLI, Float to Live
  https://rnli.org/safety/float
American Red Cross, Swim safety
  https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/water-safety/swim-safety


FONTS
-----
Poppins and Inter are free fonts released under the SIL Open Font License,
so they can be included with the website.
