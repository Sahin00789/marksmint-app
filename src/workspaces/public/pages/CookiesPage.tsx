import React from 'react';
import { InfoPage } from '../components/InfoPage.js';
import { cookiesPage } from '../data/info-pages.js';

export const CookiesPage: React.FC = () => <InfoPage page={cookiesPage} />;
