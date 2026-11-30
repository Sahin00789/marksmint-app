import React from 'react';
import { InfoPage } from '../components/InfoPage.js';
import { faqPage } from '../data/info-pages.js';

export const FaqPage: React.FC = () => <InfoPage page={faqPage} />;
