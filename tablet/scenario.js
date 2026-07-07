// Generated from scenario/nursing-prioritization.js by scripts/sync-tablet-scenario.mjs.
// Edit the authoritative Scenario source, then regenerate this portable Tablet copy.

export const NURSING_PRIORITIZATION_SCENARIO = Object.freeze({
  "id": "nursing-prioritization",
  "title": "Prioritization Challenge",
  "correctOrder": [
    "E",
    "C",
    "D",
    "B",
    "A"
  ],
  "patientPitch": -9,
  "videos": {
    "room": "Room_Static_30s_high.mp4",
    "report": "Report_ToStudents_1.mp4"
  },
  "patients": [
    {
      "id": "A",
      "name": "Patient A",
      "condition": "Back Surgery",
      "correctPriority": 5,
      "yaw": -33,
      "inspectVideo": "Patient_A_Static.mp4",
      "hazards": [
        "bedPan",
        "callBell"
      ]
    },
    {
      "id": "B",
      "name": "Patient B",
      "condition": "GI Bleed / Ulcer",
      "correctPriority": 4,
      "yaw": 2,
      "inspectVideo": "Patient_B_Static.mp4",
      "hazards": [
        "medication",
        "foodCommode"
      ]
    },
    {
      "id": "C",
      "name": "Patient C",
      "condition": "Hip Fracture / Blood Clot",
      "correctPriority": 2,
      "yaw": 36,
      "inspectVideo": "Patient_C_Static.mp4",
      "hazards": [
        "sideRail",
        "tourniquet"
      ]
    },
    {
      "id": "D",
      "name": "Patient D",
      "condition": "Hysterectomy / Fibroids",
      "correctPriority": 3,
      "yaw": 150,
      "inspectVideo": "Patient_D_Static.mp4",
      "hazards": [
        "vitalSigns",
        "nasalCannula"
      ]
    },
    {
      "id": "E",
      "name": "Patient E",
      "condition": "Pneumonia",
      "correctPriority": 1,
      "yaw": -170,
      "inspectVideo": "Patient_E_Static.mp4",
      "hazards": [
        "bedHigh",
        "foley"
      ]
    }
  ],
  "infoCards": [
    {
      "id": "callBell",
      "label": "Call Bell",
      "image": "Call Bell Info.jpg"
    },
    {
      "id": "bedPan",
      "label": "Bed Pan",
      "image": "Bed Pan Info.jpg"
    },
    {
      "id": "medication",
      "label": "Medication",
      "image": "Medication Info.jpg"
    },
    {
      "id": "foodCommode",
      "label": "Food on Commode",
      "image": "Food on Commode Info.jpg"
    },
    {
      "id": "tourniquet",
      "label": "Tourniquet",
      "image": "Tourniquet Info.jpg"
    },
    {
      "id": "sideRail",
      "label": "Side Rail",
      "image": "Side Rail Info.jpg"
    },
    {
      "id": "vitalSigns",
      "label": "Vital Signs",
      "image": "VS Info.jpg"
    },
    {
      "id": "nasalCannula",
      "label": "Nasal Cannula",
      "image": "Nasal Cannula Info.jpg"
    },
    {
      "id": "bedHigh",
      "label": "Bed High",
      "image": "Bed High Info.jpg"
    },
    {
      "id": "foley",
      "label": "Foley Catheter",
      "image": "Foley Info.jpg"
    }
  ]
});
