# Media Files

The GitHub repository intentionally contains the code, documentation, deploy scripts, scenario data, root `images/`, and tests. It does not contain the large video media or generated transfer ZIPs.

## What Stays Out Of Git

- `video/`
- `app/video/`
- `tablet/video/`
- `dist/`
- `*.mov`
- `*.mp4`

The raw source videos are several GB and should be stored in Drive, OneDrive, external storage, or copied directly to the Igloo server. Do not commit them to GitHub.

## Runtime Media Needed On The Server

The app expects optimized browser media under:

```powershell
video\web\
app\video\web\
tablet\video\web\
```

The current runtime proxy set is:

```text
Credits.mp4
Opening_Scene_Loop.mp4
Patient_A_Static.mp4
Patient_B_Static.mp4
Patient_C_Static.mp4
Patient_CtoE_Static.mp4
Patient_CtoE_Static (1).mp4
Patient_CtoE_Static (2).mp4
Patient_D_Static.mp4
Patient_E_Static.mp4
Report_ToStudents_1.mp4
Room_Static_30s.mp4
Room_Static_30s_high.mp4
```

## Rebuilding Proxies From Raw Media

Place the raw videos in `video\` with their original filenames, then run:

```powershell
cd app
npm install
npm run sync:scenario
node scripts\make-proxies.mjs
```

That writes optimized H.264 proxies into `video\web\`.

## After Cloning From GitHub

1. Copy or regenerate `video\web\`.
2. Recreate the video junctions if they are missing:

```powershell
New-Item -ItemType Junction -Path app\video -Target ..\video
New-Item -ItemType Junction -Path tablet\video -Target ..\video
```

3. Recreate image junctions if they are missing:

```powershell
New-Item -ItemType Junction -Path app\images -Target ..\images
New-Item -ItemType Junction -Path tablet\images -Target ..\images
```

4. Validate a server package or installed server root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\validate-server-package.ps1 -Root D:\NursingSim
```

For the Igloo handoff, prefer the validated server-transfer ZIP when available because it already includes real `app\video\web`, `tablet\images`, deploy files, and no raw `.mov` source media.
