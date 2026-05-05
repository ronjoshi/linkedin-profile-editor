export type Experience = {
  id: string;
  title: string;
  company: string;
  employmentType?: string;
  location?: string;
  startDate: string;
  endDate?: string;
  current?: boolean;
  description?: string;
};

export type Education = {
  id: string;
  school: string;
  degree?: string;
  fieldOfStudy?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
};

export type Skill = {
  id: string;
  name: string;
  endorsements?: number;
};

export type Profile = {
  fullName: string;
  headline: string;
  location: string;
  about: string;
  avatarUrl?: string;
  bannerUrl?: string;
  connections?: number;
  experiences: Experience[];
  education: Education[];
  skills: Skill[];
  linkedinUrl?: string;
};
