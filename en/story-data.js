(() => {
  'use strict';
  // Stable speaker IDs preserve existing styling and saves; historical identities are in cast.
  const cast = {
  "chen": {
    "name": "Yuan Tong",
    "tag": "Early Ming astronomer",
    "role": "Lead research · Local calendar calculation and method adaptation",
    "color": "#687969",
    "bio": "An early Ming astronomer who served as a timekeeping specialist and later headed the Imperial Astronomical Bureau. He studied Huihui solar calculations and completed Weidu Taiyang Tongjing in 1396. He leads adaptation and checking in the game. The meetings and dialogue are dramatized."
  },
  "ma": {
    "name": "Mashayihei",
    "tag": "Scholar of Islamic astronomy",
    "role": "Explanation of the original book·Islamic astronomical knowledge",
    "color": "#526e83",
    "bio": "A scholar of Islamic astronomy who helped Wu Bozong, Li Chong and others translate astronomical works for the Ming court in 1382. No modern nationality is assigned here. His collaboration with Yuan Tong and Zhang Fu on this example is an educational dramatization, not evidence of a documented meeting or teacher–student relationship."
  },
  "shen": {
    "name": "Zhang Fu",
    "tag": "Astronomical official returning from study",
    "role": "Communicate and paraphrase · Organize study notes",
    "color": "#a7754e",
    "bio": "One of three astronomical officials sent to study Huihui methods in 1385, with Cheng Zhu and Hou Zheng. They returned with notes three years later. This is the astronomical official Zhang Fu, not the military commander of the same name. The copying mistake and checklist are fictional."
  },
  "you": {
    "name": "You",
    "tag": "Junior recorder",
    "role": "Player · Record, convert and verify",
    "color": "#87769a",
    "bio": "A fictional note-taker designed for teaching. Assists in organizing materials from different astronomical traditions, retrieving missing explanations, converting lookup table inputs, and independently checking simulated observations."
  }
};
  const scenes = {
  "observeA": {
    "chapter": "Prologue · About 1388 · Return from studying notes",
    "title": "Two astronomical traditions at one desk",
    "setting": "Early Ming China, around 1388. Zhang Fu and his colleagues return with notes on Huihui astronomical methods, which Yuan Tong begins to study. This educational story brings Yuan Tong, Mashayihei and Zhang Fu together at an observatory. Help them understand the sources and turn them into usable instructions.",
    "lines": [
      {
        "who": "shen",
        "text": "In 1385, Cheng Zhu, Hou Zheng and I were sent to study Huihui astronomical methods. After three years, we returned with these notes. Now we must explain what we learned so our colleagues can use it."
      },
      {
        "who": "ma",
        "text": "Everyone, when I collaborate with Wu Bozong, Li Chong and others to translate a book, we must first explain the original text and then consider the Chinese text together. These tables follow the Islamic astronomical tradition. The text has been translated, but how to use it must also be explained clearly."
      },
      {
        "who": "chen",
        "text": "We already have our own tradition of astronomical calculation. To study these incoming methods, we must understand their rules, then work out how to use them with local records. Zhang Fu, leave both the study notes and the observation book here."
      },
      {
        "who": "you",
        "text": "So I must do more than copy a table: I need to understand what its numbers mean?"
      },
      {
        "who": "ma",
        "text": "Exactly, my friend. Let me explain unfamiliar terms using the original text. Please also teach me your recording conventions. This translation becomes useful only when we understand each other."
      },
      {
        "who": "shen",
        "text": "Mr. Yuan Tong’s local observation book and the solar calculation materials provided by Mashayihei are here. I put the calculation notes on the same day onto a checklist. After you finish practicing the observations, we can check them together."
      },
      {
        "who": "chen",
        "text": "First use a Jianyi instrument to record Regulus XIV, and practice recording the time, direction and height together. The star positions are recorded and trained; the schematic results of the sun calculation must be checked with the sun shadow during the day."
      },
      {
        "who": "you",
        "text": "I wrote down the complete readings and then went back to the desk to check with everyone."
      }
    ],
    "task": "Approach the central instrument, press H to point near Regulus, fine-tune the direction and height, align and right-click to record.",
    "context": "There is documentary evidence for the translation of books in 1382, the sending of personnel to study in 1385, and the notes brought back in about 1388. The scenes, dialogues and player identities of the three historical figures studied together here are educational dramatizations, and it cannot be concluded that Mashayihei is Zhang Fu’s direct teacher. The starry sky uses the modern dates marked and does not restore the 1388 sky.",
    "action": "Read the dialogue. Begin observing",
    "cue": "Yuan Tong: First read the conversations between colleagues to understand the origin of the knowledge, and then practice observation."
  },
  "align": {
    "chapter": "Chapter 1 · About 1388 · Go back to the original text",
    "title": "What is missing from the checklist?",
    "setting": "Zhang Fu put the number of days on the same observation date in the two materials of Yuan Tong and Mashayihei into a checklist: 120 days in one column and 30 days in the other column. The source of the material is stated, but the starting point is not copied.",
    "lines": [
      {
        "who": "shen",
        "text": "I copied the columns from separate sources: day 120 from Yuan Tong’s materials, and day 30 from Mashayihei’s. I checked: both refer to the same observation date."
      },
      {
        "who": "you",
        "text": "It’s all tonight, why are there two days?"
      },
      {
        "who": "chen",
        "text": "Don’t change the numbers yet. The calculation conventions of the two sets of materials may be different, so you should first check how they are counted."
      },
      {
        "who": "ma",
        "text": "Please allow me to read the original book first. According to the method I have learned, the numbers in the table must be read together with the instructions for use. We went to the desk and checked the headers of the two documents; I explained my notes, and Mr. Yuan Tong checked the local records."
      },
      {
        "who": "shen",
        "text": "I kept both sources. I copied the sources and day counts, but left out the headings that explain them. Let us check how each column counts its days."
      }
    ],
    "task": "Go to the calendar desk on the left to check the original book and calculation instructions, find the starting point, and then use the schematic ruler to verify the correspondence.",
    "context": "The 120th and 30 days of the same day and the missing column headers are all teaching plots. The historical adaptation was to accommodate local computing conventions and was not caused by this excerpt error.",
    "question": "Can I just change one number to another?",
    "answer": "Mashayihei: My friend, don’t rush to change it yet. Please find the instructions for each column to see which day it starts from. You can’t just copy the numbers; the two writing methods are different, which is not enough to determine which record is wrong.",
    "action": "Go back to the original material",
    "cue": "Mashayihei: Please read the header of the column first, and then judge the numbers."
  },
  "compare": {
    "chapter": "Chapter 2 · Understand the rules and then adapt",
    "title": "Write the corresponding relationship clearly",
    "setting": "The equinoxes on the two rulers have coincided. Observation A’s marker also points to the same location.",
    "lines": [
      {
        "who": "chen",
        "text": "The rulers are aligned. Count along the upper ruler to observation A, and then look at the same point on the lower ruler."
      },
      {
        "who": "you",
        "text": "The upper ruler is one hundred and twenty, and the lower ruler is thirty. The difference in the schematic ruler is ninety, and both numbers can represent the same day."
      },
      {
        "who": "shen",
        "text": "The local column is calculated from the winter solstice, and the column passed to the method is calculated from the vernal equinox. I filled in the missing explanations and kept both ways of writing."
      },
      {
        "who": "ma",
        "text": "Ah, that’s clear. You count from the winter solstice, this original table counts from the vernal equinox. The same day can be notated in two ways; if you want to use the original table, please change the number of days according to its agreement."
      },
      {
        "who": "chen",
        "text": "Today I will convert the input first so that colleagues can check the entries. Further adaptation of the entire method also requires checking of tables, starting values ​​and calculation steps."
      },
      {
        "who": "you",
        "text": "Therefore, to overcome the language barrier, you still need to understand the calculation rules before you can use the method."
      },
      {
        "who": "ma",
        "text": "That’s right. Please also note the local usage beside it, so that I can understand why you adjust it like this. Then we recalculated together to see if the original meaning had been distorted during the rewriting."
      }
    ],
    "task": "Click ”Count from Winter Solstice” and ”Count from Vernal Equinox” respectively, check the correspondence between 120 and 30, and then write in your notes.",
    "context": "360 indicates the day and 90 days from the winter solstice to the spring equinox are teaching simplifications. The ruler demonstrates the starting point relationship, but is not a restoration of Yuan Tong’s real algorithm.",
    "question": "Why can’t we just change the header?",
    "answer": "Mashayihei: Let me put it another way: translating a name does not mean changing the algorithm. The values ​​in the table match the original starting point. If you only change the header, the values ​​will not change accordingly. The position of the celestial body at the starting point and the supporting forms must be checked item by item. Today, let’s sort out the days in these two columns.",
    "action": "Return book count",
    "cue": "Zhang Fu: Both writing methods should be retained, and the starting point of each should be clearly stated."
  },
  "plan": {
    "chapter": "Chapter 3 · Preparation for the test",
    "title": "Schedule the daytime shadow measurement",
    "setting": "Teaching observatory, circa 1388. Mashayihei explained the table for calculating the vernal equinox, Yuan Tong prepared local shadow measurement records, and Zhang Fu was responsible for recalculating according to the original table.",
    "lines": [
      {
        "who": "ma",
        "text": "According to the convention of this exercise sheet, we start counting from the vernal equinox. Look, everyone, can you choose the local noon sixty days after the vernal equinox? First try to calculate the height of the sun, and then see how long it corresponds to the solar shadow."
      },
      {
        "who": "chen",
        "text": "Our gnomon is two metres high. Enter the date in the journal using the winter-solstice convention, so the starting points do not get mixed up at the table."
      },
      {
        "who": "you",
        "text": "Add the ninety days from the winter solstice to the spring equinox and give it to Zhang Fu for verification."
      },
      {
        "who": "shen",
        "text": "I also keep the sixty days in my study notes. I will recalculate according to the original table. You can use the rewritten records to look up the table and see if the two paths can get the same result."
      }
    ],
    "task": "In your notes, change the date 60 days after the vernal equinox to the date starting from the winter solstice, and arrange for daytime shadow measurement.",
    "context": "Use synthetic solar altimeter and solar shadow to demonstrate adaptation and verification without restoring the ancient solar algorithm.",
    "action": "Go to Notes to arrange shadow measurement",
    "cue": "Zhang Fu: First set the same day, and then check the same entry."
  },
  "booked": {
    "chapter": "Chapter 3 · Preparation for the test",
    "title": "The date matches, next step is to check the table",
    "setting": "I wrote in my notes: 150 symbolic days after the winter solstice, which corresponds to 60 symbolic days after the vernal equinox.",
    "lines": [
      {
        "who": "shen",
        "text": "Ninety plus sixty, one hundred and fifty, the date is correct."
      },
      {
        "who": "ma",
        "text": "Remember, the notes follow a familiar starting point, and the original table still keeps its own terms. Before looking up the table, subtract ninety to get the number of days this table will use."
      },
      {
        "who": "you",
        "text": "So when I write one hundred and fifty in my notes, I have to look up sixty in the table, but I can’t just look for one hundred and fifty."
      },
      {
        "who": "chen",
        "text": "right. Write down the forecast first, then go see the shadow of the sun. I can’t go back and change my forecast after watching the shadow."
      }
    ],
    "task": "Return to the journal and select “Begin daytime shadow measurement”. Convert the day count and consult the table, then measure independently.",
    "context": "The research scenario involving historical figures is an educational dramatization; only input adaptation is demonstrated here, and the results of the writings in 1396 will be explained separately at the end.",
    "action": "Return to notes",
    "cue": "Yuan Tong: Keep the forecast first, then read the sun shadow."
  },
  "observeB": {
    "chapter": "Chapter 4 · Testing during the day",
    "title": "Take the calculated results into the sunlight and check them",
    "setting": "Daylight reaches the observatory. A two-metre gnomon now stands over a graduated shadow board. This teaching scene represents local noon.",
    "lines": [
      {
        "who": "ma",
        "text": "Now, please unfold the record of one hundred and fifty days after the winter solstice. First change it to the number of days of the vernal equinox used in this table, and then check the corresponding sun altitude. Let’s take it step by step."
      },
      {
        "who": "you",
        "text": "Once you choose the height, how do you know how long the shadow is?"
      },
      {
        "who": "chen",
        "text": "The tool here will calculate the shadow length based on the height of the table and the height of the sun. Write down the result, then move the cursor on the ground and read the scale at the end of the shadow."
      },
      {
        "who": "shen",
        "text": "I recalculated based on the vernal equinox days in the study notes. You can convert based on local records and look up the table. First check whether there are any errors in the adaptation, and then jointly save the difference between the prediction and the interpretation."
      }
    ],
    "task": "Convert to the number of days after the vernal equinox, select the table item, write down the forecast; move the cursor to read the image, check and submit the first draft.",
    "context": "The use of modern geometric relations and synthetic observation data to assist teaching is not the original table of the Yuan Dynasty, and cannot be used to judge the accuracy of the two historical calendars.",
    "action": "Approaching the gnomon",
    "cue": "Yuan Tong: Read the end of the shadow, don’t fill in the numbers according to the forecast."
  },
  "done": {
    "chapter": "Final Chapter · About 1388 · Leaving instructions that can be recalculated",
    "title": "A draft that colleagues can check",
    "setting": "You put the starting point comparison, table lookup steps, shadow length forecast and simulated shadow measurement results into the same manuscript.",
    "lines": [
      {
        "who": "shen",
        "text": "I rechecked the line sixty days after the vernal equinox, and it is consistent with your converted forecast. Input adaptation in this tutorial example did not change the results."
      },
      {
        "who": "you",
        "text": "The measured shadow still differs slightly from the prediction. I have recorded the difference too."
      },
      {
        "who": "chen",
        "text": "Keep it. You can’t just erase it just to match it. More dates and more entries must be checked continuously."
      },
      {
        "who": "ma",
        "text": "There is one more thing, please pay attention: where does the original book come from, how to interpret the terms, and what conversion steps have been added in the local area, are they all clearly stated? Later generations should also be able to distinguish between the original method and the adaptation."
      },
      {
        "who": "shen",
        "text": "Written clearly: The original table rules are retained, the conversion steps are noted separately, and the unapproved areas are also listed on the last page."
      },
      {
        "who": "chen",
        "text": "This manuscript leaves behind a process of shared learning: scholars from the Western Regions explained the original method, colleagues who went to study brought back knowledge, and we then organized and tested it according to local needs. Learning from each other’s strengths must be based on whether each step can be understood and recalculated."
      }
    ],
    "task": "Check out the first draft of the solar algorithm adaptation and check the results, or return to the observatory.",
    "context": "This game completes a fictional teaching example. Research dates Yuan Tong’s Weidu Taiyang Tongjing to 1396. Our fictional draft is neither its original manuscript nor the cause of its creation.",
    "action": "View the first draft of the study",
    "cue": "Zhang Fu: The first draft can be recalculated, and more entries and observations are left to be continued."
  }
};
  function portrait(id) {
    const person=cast[id]||cast.you;
    const artwork={chen:'portrait-yuan-tong.png',ma:'portrait-mashayihei.png',shen:'portrait-zhang-fu.png'}[id];
    if(artwork)return '<span class="portrait-thumb" aria-hidden="true"><img src="'+artwork+'" alt="" decoding="async" draggable="false"></span>';
    const hair=id==='shen'?'<path d="M25 34L29 15Q48 10 67 15L71 34Z" fill="#414841"/><path d="M27 30H69" stroke="#b6a37f" stroke-width="3"/>':
      id==='ma'?'<path d="M25 33Q27 11 48 11Q70 12 71 33Z" fill="#304954"/><path d="M27 29H69" stroke="#c4b48b" stroke-width="4"/>':
      '<path d="M25 34L27 16Q48 8 69 16L71 34Z" fill="#343e3b"/><path d="M26 31H70" stroke="#b7aa8c" stroke-width="3"/>';
    return '<svg viewBox="0 0 96 112" aria-hidden="true" focusable="false"><rect width="96" height="112" rx="12" fill="'+person.color+'" opacity=".14"/><path d="M9 112V95Q12 72 36 70H60Q84 72 87 95V112" fill="'+person.color+'"/><path d="M37 65H59V80L48 92 37 80Z" fill="#cba581"/><path d="M31 75L48 93 63 76 68 112H25Z" fill="#ece0c5"/><path d="M30 78L48 95 60 112H10V95Q14 80 30 78" fill="'+person.color+'"/><ellipse cx="48" cy="45" rx="22" ry="29" fill="#d9b995"/>'+hair+'<path d="M34 43H41M55 43H62" stroke="#4d453b" stroke-width="2" stroke-linecap="round"/><path d="M48 46L45 54H50M41 61Q48 64 55 61" fill="none" stroke="#9a7255" stroke-width="1.5"/>'+(id==='chen'?'<path d="M37 63Q48 77 59 63L54 83 48 89 41 82Z" fill="#61605a"/>':'')+'</svg>';
  }
  const artwork={chen:'portrait-yuan-tong.png',ma:'portrait-mashayihei.png',shen:'portrait-zhang-fu.png'};
  const artCredit='AI-generated character illustrations based on historical roles, not authentic historical portraits.';
  window.ObservatoryStory={cast, scenes, portrait, artwork, artCredit};
})();
