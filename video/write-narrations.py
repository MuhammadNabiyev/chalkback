"""Matched narration editions. Only the extraction paragraph changes."""
import json
from pathlib import Path
HERE=Path(__file__).resolve().parent
lines=[
('intro','Feedback during the lesson','Chalkback is a classroom feedback tool, made for AWS Amplify Your Ideas. A worksheet can show where pupils need help, while the lesson is still happening.'),
('upload','Start with a worksheet','The teacher signs in and chooses a phone photo of a fractions worksheet on the upload screen. There is no quiz to type from scratch.'),
('extraction','From photo to questions','The photo goes to the extraction step; this recording shows the labelled sample result. All eight questions are ready for review. The teacher checks the proposed key before the class sees it.'),
('review','Check the answer key','The review screen keeps the questions and answer key editable. Here, the teacher changes the wording of the first question and checks that three quarters is selected. Short answers can have several accepted forms.'),
('start','Open the live board','Save the quiz and start a session. The projector board gives this lesson its own four letter code. It begins with an empty class, ready for students to join.'),
('join','Join on a phone','On a phone, a student enters that code and a first name. No student account is needed. In this recording, six demo students join from phone sized browsers.'),
('answer','Answer at your own pace','Students answer one question at a time. Choices are large enough to tap, and short answers use a simple text field. Each response is sent back to the same live lesson.'),
('results','Decide what to teach again','Now the board shows the class results: percent correct for each question, and the most common wrong answer. Reteach first points to the weakest question. Here, confusing one quarter with three quarters gives the teacher something specific to explain again.'),
('summary','Keep the class summary','The teacher ends the lesson and opens a printable summary. It keeps the question results and the suggested focus for next time. The same class evidence is ready to print or save as a PDF.'),
('architecture','How it is built','Chalkback runs on AWS Amplify Gen three: one deploy for hosting, managed Postgres and sign in. This is the real project configuration. Row level security ties every lesson to its teacher, and student answers go through server routes. It was built with the aws amplify skill from the AWS Agent Toolkit.'),
('close','Chalkback','Less time waiting for marking, and a clearer next step. Explore the public demo at chalkback dot amplify dot app. Chalkback, built for AWS Amplify Your Ideas.'),
]
today=[dict(id=i,scene=s,say=t) for i,s,t in lines]
final=[dict(x) for x in today]
final[2]['say']='Amazon Bedrock with Nova Lite reads the photo and proposes questions and an answer key. Eight questions are ready for review. The teacher checks the proposed key before the class sees it.'
for name,data in [('narration',today),('narration-final',final)]:
    (HERE/f'{name}.json').write_text(json.dumps(data,indent=2),encoding='utf-8')
    (HERE/f'{name}.txt').write_text('\n\n'.join(x['say'] for x in data)+'\n',encoding='utf-8')
    print(name,sum(len(x['say'].split()) for x in data),'words; extraction',len(data[2]['say'].split()))
