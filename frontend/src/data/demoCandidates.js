// Synthetic inputs only. They fill in the form; every result comes from a live screening.
const jobDescription = `Full-Stack Developer (MERN)

We are hiring a developer to build internal business applications.

Must have:
- 2+ years building production web applications with React
- Node.js and Express REST API development
- MongoDB data modelling
- Automated testing

Nice to have:
- Docker
- CI/CD pipelines`;

export const DEMO_CANDIDATES = [
  {
    label: 'Qualified candidate',
    jobDescription,
    candidateEmail: 'asha.verma@example.com',
    resumeText: `Asha Verma
Full-Stack Developer
asha.verma@example.com | +91 98765 43210 | linkedin.com/in/asha-verma-demo
Address: 14 Lake View Road, Pune 411001
Date of Birth: 12/04/1996

EXPERIENCE
Software Developer, Northwind Retail Systems (2021 - 2024)
- Built a React order-management dashboard used daily by 300 store staff, with server-side pagination that cut page load from 6s to 1.5s.
- Designed 25 Express REST endpoints in Node.js with JWT authentication and request validation.
- Modelled orders and inventory in MongoDB, adding compound indexes that reduced the slowest report from 9s to 400ms.
- Wrote 180 Jest and Supertest tests and a Cypress checkout suite; coverage rose from 20% to 82%.
- Containerised the services with Docker and set up a GitHub Actions pipeline that runs tests and deploys on merge.

PROJECTS
Shift Planner: React and Express application with MongoDB change streams for live rota updates, used by two clinics.

EDUCATION
B.Tech Computer Science, Pune Institute of Technology, 2018`,
  },
  {
    label: 'Keyword-stuffed resume',
    jobDescription,
    candidateEmail: 'rohan.mehta@example.com',
    resumeText: `Rohan Mehta
rohan.mehta@example.com | 9876501234

Highly motivated Full-Stack Developer and expert in all modern technologies.

SKILLS
React, Redux, Node.js, Express, MongoDB, REST API, Jest, Cypress, automated testing, Docker, Kubernetes, CI/CD, AWS, Azure, Python, Java, Go, GraphQL, Microservices, Machine Learning, Blockchain.

SUMMARY
Expert in React, Node.js, Express and MongoDB. Strong knowledge of automated testing, Docker and CI/CD. Passionate team player with excellent communication skills. React React.js ReactJS MERN MERN Stack Full-Stack.`,
  },
];
