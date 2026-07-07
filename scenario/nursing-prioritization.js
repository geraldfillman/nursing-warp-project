// Authoritative Scenario content for the Nursing Prioritization Simulation.
//
// Clinical facts, media names, and safety-item mappings live here first. The cylinder app imports
// this module directly; the Tablet gets a generated local copy so tablet/ remains portable.

function freezeArray(items) {
  return Object.freeze(items.map((item) => Object.freeze(item)));
}

export const NURSING_PRIORITIZATION_SCENARIO = Object.freeze({
  id: 'nursing-prioritization',
  title: 'Prioritization Challenge',
  correctOrder: Object.freeze(['E', 'C', 'D', 'B', 'A']),
  patientPitch: -9,
  videos: Object.freeze({
    room: 'Room_Static_30s_high.mp4',
    report: 'Report_ToStudents_1.mp4',
  }),
  patients: freezeArray([
    {
      id: 'A',
      name: 'Patient A',
      condition: 'Back Surgery',
      correctPriority: 5,
      yaw: -33,
      inspectVideo: 'Patient_A_Static.mp4',
      hazards: Object.freeze(['bedPan', 'callBell']),
    },
    {
      id: 'B',
      name: 'Patient B',
      condition: 'GI Bleed / Ulcer',
      correctPriority: 4,
      yaw: 2,
      inspectVideo: 'Patient_B_Static.mp4',
      hazards: Object.freeze(['medication', 'foodCommode']),
    },
    {
      id: 'C',
      name: 'Patient C',
      condition: 'Hip Fracture / Blood Clot',
      correctPriority: 2,
      yaw: 36,
      inspectVideo: 'Patient_C_Static.mp4',
      hazards: Object.freeze(['sideRail', 'tourniquet']),
    },
    {
      id: 'D',
      name: 'Patient D',
      condition: 'Hysterectomy / Fibroids',
      correctPriority: 3,
      yaw: 150,
      inspectVideo: 'Patient_D_Static.mp4',
      hazards: Object.freeze(['vitalSigns', 'nasalCannula']),
    },
    {
      id: 'E',
      name: 'Patient E',
      condition: 'Pneumonia',
      correctPriority: 1,
      yaw: -170,
      inspectVideo: 'Patient_E_Static.mp4',
      hazards: Object.freeze(['bedHigh', 'foley']),
    },
  ]),
  infoCards: freezeArray([
    { id: 'callBell', label: 'Call Bell', image: 'Call Bell Info.jpg' },
    { id: 'bedPan', label: 'Bed Pan', image: 'Bed Pan Info.jpg' },
    { id: 'medication', label: 'Medication', image: 'Medication Info.jpg' },
    { id: 'foodCommode', label: 'Food on Commode', image: 'Food on Commode Info.jpg' },
    { id: 'tourniquet', label: 'Tourniquet', image: 'Tourniquet Info.jpg' },
    { id: 'sideRail', label: 'Side Rail', image: 'Side Rail Info.jpg' },
    { id: 'vitalSigns', label: 'Vital Signs', image: 'VS Info.jpg' },
    { id: 'nasalCannula', label: 'Nasal Cannula', image: 'Nasal Cannula Info.jpg' },
    { id: 'bedHigh', label: 'Bed High', image: 'Bed High Info.jpg' },
    { id: 'foley', label: 'Foley Catheter', image: 'Foley Info.jpg' },
  ]),
});
