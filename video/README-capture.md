# Local demo capture

These are invented test values for the throwaway local backend only.

- App: http://localhost:3002
- Backend: http://localhost:3001
- Mail inbox: http://localhost:8025
- Student names: Aysel, Murad, Leyla, Elvin, Nigar, Tural
- Teacher viewport: 1920 × 1080, deviceScaleFactor 1
- Student viewport: 390 × 844, deviceScaleFactor 1
- Input: video-out/worksheet-photo-1600.jpg

No production records are used or changed. Running services are left running.
Browser storage in video-out/teacher-state.json is local capture state; it is not
part of the published video.

Quiz title: Fractions and decimals, Grade 6.
Public join link and QR: https://chalkback.amplify.app/play.

Local credentials belong only in git-ignored video-out/local-credentials.txt.
Never place passwords in this README or any tracked file.

Run capture-local.py phases in order: home, extract, student-probe, students,
finish-students, end, measure. Then run render-layers.py and build-video.py.
Each UI screenshot has a matching DOM audit; capture rejects forbidden visible
text and verifies the board join link and QR label use the public origin.
Inspect every shot image and exported frame after rendering.

narration.txt keeps today's honest sample-extraction wording. narration-final.txt
keeps the future Bedrock wording. The extraction segment is independent;
video-out/chalkback-demo-final-audio-check.txt records its timeline and narration
bounds for later replacement. Do not start Docker or stop the running services.
