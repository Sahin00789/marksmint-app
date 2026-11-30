import React from 'react';
import { InfoPage } from '../components/InfoPage.js';
import { termsPage } from '../data/info-pages.js';

export const TermsPage: React.FC = () => <InfoPage page={termsPage} />;
