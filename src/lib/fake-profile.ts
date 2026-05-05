import type { Profile } from "./profile-types";

export const FAKE_PROFILE: Profile = {
  fullName: "Alex Morgan",
  headline:
    "Senior Software Engineer @ Lumen Labs · Ex-Google · Building developer tools",
  location: "San Francisco Bay Area",
  about:
    "Software engineer with 8+ years building developer-facing products. I care about clean APIs, fast feedback loops, and making complex systems feel simple. Currently leading the platform team at Lumen Labs, where we ship infrastructure that powers thousands of internal services. Previously at Google on the Cloud Run team. Outside of work: bouldering, sourdough, and very slowly learning the cello.",
  connections: 1247,
  experiences: [
    {
      id: "exp-1",
      title: "Senior Software Engineer",
      company: "Lumen Labs",
      employmentType: "Full-time",
      location: "San Francisco, CA",
      startDate: "2022-03",
      current: true,
      description:
        "Tech lead for the platform team (5 engineers). Designed and shipped a unified service deployment pipeline that cut p95 deploy time from 22 minutes to 4. Owner of the internal API gateway serving 12k req/s.",
    },
    {
      id: "exp-2",
      title: "Software Engineer",
      company: "Google",
      employmentType: "Full-time",
      location: "Mountain View, CA",
      startDate: "2018-07",
      endDate: "2022-02",
      description:
        "Cloud Run team. Worked on autoscaling and cold-start latency. Drove a project that reduced p99 cold start by 35% for the Node.js runtime.",
    },
    {
      id: "exp-3",
      title: "Software Engineering Intern",
      company: "Stripe",
      employmentType: "Internship",
      location: "San Francisco, CA",
      startDate: "2017-05",
      endDate: "2017-08",
      description:
        "Built tooling for the Radar fraud-detection team. Shipped a feature-flag-driven A/B framework now used by 30+ teams.",
    },
  ],
  education: [
    {
      id: "edu-1",
      school: "Carnegie Mellon University",
      degree: "B.S.",
      fieldOfStudy: "Computer Science",
      startDate: "2014",
      endDate: "2018",
      description:
        "Concentration in Systems. TA'd 15-213 (Intro to Computer Systems).",
    },
  ],
  skills: [
    { id: "sk-1", name: "Distributed Systems", endorsements: 47 },
    { id: "sk-2", name: "Go", endorsements: 38 },
    { id: "sk-3", name: "TypeScript", endorsements: 52 },
    { id: "sk-4", name: "Kubernetes", endorsements: 29 },
    { id: "sk-5", name: "API Design", endorsements: 41 },
    { id: "sk-6", name: "Technical Leadership", endorsements: 22 },
  ],
};
