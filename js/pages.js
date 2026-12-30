// Page names and reference content. Rename the home buttons and page navigation here.
(function (root) {
  var PAGE_NAMES = Object.freeze({
    note: "Write Op Note",
    learn: "Caesarean Basics",
    checklist: "Theatre Checklist"
  });
  var CHECKLIST = {
  "title": "House Officer Checklist Around a Caesarean",
  "sections": [
    {
      "title": "Before theatre",
      "items": [
        "Check that signed informed consent is present"
      ]
    },
    {
      "title": "In theatre (as assistant)",
      "items": [
        "Dilute antibiotics",
        "Insert Foley catheter (elective)",
        "Perform Time Out before skin incision.",
        "Scrub in",
        "Prepare op notes"
      ]
    }
  ]
};
  var BASICS = {
  "intro": "Educational summary. Follow your supervisor and department protocol.",
  "title": "How a caesarean section is done (assistant's view)",
  "steps": [
    {
      "title": "1. Skin incision",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon feels for the pubic symphysis and both anterior superior iliac spines, checks that the drapes are level, and makes a symmetrical transverse skin incision of about 15 centimetres.",
          "source": "[Manual Module 6, Step 1, p.23]"
        },
        {
          "role": "Assistant:",
          "text": "Pass the scalpel only through the neutral kidney dish.",
          "source": "[Manual §5.2, p.17]"
        }
      ]
    },
    {
      "title": "2. Subcutaneous fat, rectus sheath and rectus muscles",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon opens the fat in the centre, stretches it sideways, opens the rectus sheath and separates the rectus muscles vertically in the midline with the fingers, avoiding blind cutting sideways near the inferior epigastric vessels.",
          "source": "[Manual Module 6, Step 2, p.23]"
        },
        {
          "role": "Assistant:",
          "text": "Use a Morris or Langenbeck retractor to expose the corners of the sheath, and check that no bowel is trapped.",
          "source": "[Manual §5.2, p.18; Manual Part 3 §3.1, p.42]"
        }
      ]
    },
    {
      "title": "3. Opening the peritoneum",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon identifies the urachus, which marks the top of the bladder, and opens the peritoneum high in the wound, preferably by stretching it with the index fingers.",
          "source": "[Manual Module 6, Step 3, p.24]"
        },
        {
          "role": "Assistant:",
          "text": "The manual does not name a separate assistant task here; in general, the assistant retracts and provides suction while the supervisor performs the primary operative steps.",
          "source": "[Manual Part 3 §3.2, p.42; Manual Part 1 §1.3, p.5]"
        }
      ]
    },
    {
      "title": "4. Retracting the bladder",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon feels both round ligaments to centre the uterus, feels the catheter balloon to locate the bladder, and dissects the bladder down only when needed.",
          "source": "[Manual Module 6, Step 4, p.24]"
        },
        {
          "role": "Assistant:",
          "text": "Place or hold the Doyen retractor gently at the lower edge of the wound to pull the bladder downwards.",
          "source": "[Manual Module 6, Step 4, p.24; Manual §5.2, p.18; Manual Part 3 §3.1, p.42]"
        }
      ]
    },
    {
      "title": "5. Opening the uterus",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon makes a gentle 2 to 3 centimetre cut in the middle of the lower segment, enters with an index finger, and stretches the opening upwards and downwards to at least 10 centimetres.",
          "source": "[Manual Module 6, Step 5, p.25]"
        },
        {
          "role": "Assistant:",
          "text": "Use suction to keep the area dry while the surgeon makes the shallow cuts, until the membranes bulge.",
          "source": "[Manual Module 6, Step 5, p.25; Manual Part 1 §1.3, p.5]"
        }
      ]
    },
    {
      "title": "6. Delivering the baby",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon removes the Doyen retractor completely, cups the back of the baby's head, lifts the head smoothly into the incision and guides the shoulders out gently.",
          "source": "[Manual Module 6, Step 6, p.25]"
        },
        {
          "role": "Assistant:",
          "text": "Make sure the Doyen retractor is completely out, then apply steady pressure through the abdomen on the top of the uterus when the surgeon directs.",
          "source": "[Manual Module 6, Step 6, p.25]"
        },
        {
          "role": "Cord:",
          "text": "The baby is kept at or below the level of the uterus for delayed cord clamping of about 60 seconds, unless immediate resuscitation is needed.",
          "source": "[Manual Module 6, Step 6, p.25]"
        }
      ]
    },
    {
      "title": "7. If the baby's head is stuck in the pelvis",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon calls a specialist, stops pulling during contractions, and lifts the whole back of the baby's head while the uterus is relaxed.",
          "source": "[Manual Module 6, Step 7, p.26]"
        },
        {
          "role": "Assistant:",
          "text": "Only a trained assistant, wearing a sterile glove, pushes the head gently upwards through the vagina during relaxation, spreading the palm and fingers over the skull; intravenous metronidazole 500 milligrams is then added.",
          "source": "[Manual Module 6, Step 7, p.26]"
        }
      ]
    },
    {
      "title": "8. Delivering the placenta",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon announces the delivery so that the anaesthetist gives a drug to contract the uterus, delivers the placenta by gentle controlled pulling on the cord, and checks that the placenta and membranes are complete.",
          "source": "[Manual Module 6, Step 8, p.26]"
        },
        {
          "role": "Assistant:",
          "text": "Repeat back any instruction for the drug that contracts the uterus.",
          "source": "[Manual Module 6, Step 8, p.26; Manual §12.1, p.40]"
        },
        {
          "role": "Gloves:",
          "text": "Change the outer sterile gloves before closure.",
          "source": "[Manual Module 6, Step 8, p.26]"
        }
      ]
    },
    {
      "title": "9. Closing the uterus",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon removes clots gently, places Green Armytage forceps on both angles and the edges, and closes the uterus, starting 0.5 to 1 centimetre beyond each angle under direct vision.",
          "source": "[Manual Module 6, Step 9, p.27]"
        },
        {
          "role": "Kanon suture:",
          "text": "The default uterine suture is Novosyn 1 (polyglactin 910); the uterus is closed in two layers, and the first layer may be locked or not locked.",
          "source": "[Kanon rule]"
        },
        {
          "role": "Assistant:",
          "text": "Use a handheld retractor to expose the uterine angles, checking that no bowel is trapped, and cut sutures while watching the scissor tips.",
          "source": "[Manual §5.2, p.18; Manual Module 5, Assistant's suture-cutting pearl, p.21]"
        }
      ]
    },
    {
      "title": "10. Checking the abdomen before closure",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon removes clots and fluid and checks that the uterine suture line and both angles are dry, both broad ligaments and the space behind the peritoneum are flat, the bladder is intact, and both ovaries and fallopian tubes have been inspected; the peritoneum is left open.",
          "source": "[Manual Module 6, Step 10, p.27]"
        },
        {
          "role": "Assistant:",
          "text": "Confirm with the surgeon and scrub nurse that the swab, needle and instrument count is correct before the sheath is closed.",
          "source": "[Manual Module 6, Step 10, p.27; Quick card, Module 3, p.7]"
        }
      ]
    },
    {
      "title": "11. Closing the rectus sheath and fat",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon checks the rectus muscles and the underside of the sheath for bleeding, leaves the muscles unsutured, closes the sheath with a continuous suture that brings the edges together without tension, and closes the fat if it is 2 centimetres thick or more.",
          "source": "[Manual Module 6, Step 11, p.28]"
        },
        {
          "role": "Kanon suture:",
          "text": "The rectus sheath is closed with Novosyn 1 (polyglactin 910) or Dafilon Loop 1 (polyamide), a non-absorbable suture; the default for the fat is Novosyn 1 (polyglactin 910).",
          "source": "[Kanon rule]"
        },
        {
          "role": "Assistant:",
          "text": "Expose the corners of the sheath with a retractor and cut the sutures with stationary scissors.",
          "source": "[Manual §5.2, p.18; Manual Module 5, Assistant's suture-cutting pearl, p.21]"
        }
      ]
    },
    {
      "title": "12. Closing the skin and finishing",
      "points": [
        {
          "role": "Surgeon:",
          "text": "The surgeon closes the skin with a continuous absorbable suture beneath the skin surface, applies a dry sterile dressing, presses the top of the uterus to confirm it is contracted, and cleans out the vagina.",
          "source": "[Manual Module 6, Step 12, p.28]"
        },
        {
          "role": "Kanon suture:",
          "text": "The default skin suture is Novosyn Quick 3/0 (polyglactin 910, fast absorbable), on a straight cutting needle 60 millimetres long.",
          "source": "[Kanon rule]"
        },
        {
          "role": "Assistant:",
          "text": "Confirm the final count and check that the urine in the catheter bag is clear, not bloody.",
          "source": "[Manual Module 6, Step 12, p.28]"
        }
      ]
    }
  ]
};
  var PAGES = { PAGE_NAMES: PAGE_NAMES, CHECKLIST: CHECKLIST, BASICS: BASICS };
  if (typeof module !== "undefined" && module.exports) module.exports = PAGES;
  else root.OPNOTE_PAGES = PAGES;
})(typeof self !== "undefined" ? self : this);
