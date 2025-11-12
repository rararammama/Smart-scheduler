// hooks/useNavBlob.js
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export const useNavBlob = (navItems) => {
  const location = useLocation();
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const currentPath = location.pathname;
    const index = navItems.findIndex(item => item.path === currentPath);
    if (index !== -1) {
      setActiveIndex(index);
    }
  }, [location.pathname, navItems]);

  return { activeIndex, setActiveIndex };
};