# G Fitness

A full-stack fitness tracking web application built with React and a serverless AWS backend. The project was built to explore and integrate multiple AWS services into a production-style application.

Live at: [CloudFront distribution]

---

## Features

**Authentication**
- User registration with email verification via AWS Cognito
- Secure sign-in and sign-out with access token storage
- Password validation enforcing strength requirements
- Password reset by emailed code

**Workout Logging**
- Create, edit, and delete workouts
- Log exercises by muscle group with sets, reps, weight, and weight type
- Log holds and cardio by time and distance
- Support for assisted machine exercises (weight stored as negative to distinguish from loaded exercises)
- In-progress workout state persisted to localStorage so data is not lost on page refresh

**Workout History**
- View all past workouts sorted by date
- Expandable entries to inspect individual exercises
- Inline edit and delete actions

**Analytics**
- Per-exercise progression charts for heaviest weight and total volume over time
- Percentage change metrics comparing latest session to the previous session and to the first recorded session
- Handles assisted-to-weighted transitions in progression calculations
- Counts body weight on pull-ups, dips and push-ups, so assisted, bodyweight and weighted sets share one chart
- Body weight log and chart
- Training calendar with weekly streaks

**Group leaderboard**
- Private groups joined by invite code, scored each week on days trained and personal records

---

## Architecture

```
Browser (React SPA)
    |
    |-- Auth ---------> AWS Cognito
    |
    |-- API calls ----> AWS API Gateway --> AWS Lambda (Node.js)
                                                |
                                                |-- Workouts --> AWS DynamoDB
```

**Frontend** is built with React, bundled, and deployed to an S3 bucket served through a CloudFront distribution.

**Backend** is fully serverless: one Lambda function (`backend/index.mjs`) behind API Gateway. The gateway checks the Cognito login on every route, and the function only ever touches the signed-in user's data.

**Monitoring** is handled through CloudWatch logs attached to each Lambda.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, TanStack Query |
| Auth | AWS Cognito |
| API | AWS API Gateway |
| Compute | AWS Lambda (Node.js) |
| Database | AWS DynamoDB |
| Storage | AWS S3 |
| CDN / Hosting | AWS CloudFront |
| Monitoring | AWS CloudWatch |

---

## Running it

```
cp .env.example .env   # fill in the API address and Cognito client ID
npm install
npm run dev
```

`npm run build` type-checks and writes the site to `build/`.

---

## Planned

- Username-based login (currently email only)
- Workout recommendation engine using ML
- Custom domain via Route 53
