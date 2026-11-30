import React from 'react';
import { InfoPage } from '../components/InfoPage.js';
import { aboutPage } from '../data/info-pages.js';

export const AboutPage: React.FC = () => <InfoPage page={aboutPage} />;
