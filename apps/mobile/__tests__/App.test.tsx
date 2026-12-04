import React from 'react';
import { render } from '@testing-library/react-native';
import App from '../App';

describe('App smoke test', () => {
  it('renders the Career Navigator GUAP bootstrap screen cleanly', () => {
    const { getByTestId, getByText } = render(<App />);

    expect(getByTestId('bootstrap-root')).toBeTruthy();
    expect(getByText('Карьерный навигатор ГУАП')).toBeTruthy();
    expect(getByTestId('bootstrap-status')).toBeTruthy();
  });
});
