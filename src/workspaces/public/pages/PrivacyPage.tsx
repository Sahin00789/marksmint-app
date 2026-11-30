import React from 'react';
import { InfoPage } from '../components/InfoPage.js';
import { privacyPage } from '../data/info-pages.js';

export const PrivacyPage: React.FC = () => <InfoPage page={privacyPage} />;
