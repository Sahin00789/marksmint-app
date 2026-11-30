import React from 'react';
import { InfoPage } from '../components/InfoPage.js';
import { contactPage } from '../data/info-pages.js';

export const ContactPage: React.FC = () => <InfoPage page={contactPage} />;
