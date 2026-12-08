import { Ionicons } from '@expo/vector-icons';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import Octicons from '@expo/vector-icons/Octicons';
import { Tabs } from 'expo-router';
import { useState } from 'react';

import { AddActionSheet } from '@/components/add-action-sheet';
import { Colors } from '@/constants/colors';

/** The part of the tab navigator's navigation object the + menu uses. */
interface TabNavigation {
  navigate: (screen: 'ratings' | 'suggestions') => void;
}

export default function TabsLayout() {
  // The + tab opens a menu (rate or suggest) instead of going straight to Add Rating.
  // The tab navigator's own navigation object is kept from the + press: this
  // layout sits outside the tabs, so useRouter() here can't switch between them.
  const [addMenu, setAddMenu] = useState<TabNavigation | null>(null);

  // Opens the chosen screen, then closes the menu.
  const openFromMenu = (screen: 'ratings' | 'suggestions') => {
    addMenu?.navigate(screen);
    setAddMenu(null);
  };

  return (
    <>
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          // Cross-fade between tabs instead of snapping.
          animation: 'fade',
          tabBarActiveTintColor: Colors.maroon,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarShowLabel: false,
          tabBarStyle: {
            backgroundColor: Colors.surface,
            borderTopColor: Colors.border,
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: 'Explore',
            tabBarIcon: ({ color, size }) => <Ionicons name="compass" size={size} color={color as string} />,
          }}
        />
        <Tabs.Screen
          name="ratings"
          options={{
            title: 'Add',
            tabBarAccessibilityLabel: 'Add a rating or suggest a space',
            tabBarIcon: ({ color, size }) => <Ionicons name="add-circle-sharp" size={size} color={color as string} />,
          }}
          listeners={({ navigation }) => ({
            tabPress: (event) => {
              event.preventDefault();
              setAddMenu({ navigate: (screen) => navigation.navigate(screen) });
            },
          })}
        />
        <Tabs.Screen
          name="map"
          options={{
            title: 'Map',
            tabBarIcon: ({ color, size }) => (
              <FontAwesome6 name="map-location-dot" size={size} color={color as string} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profile',
            tabBarIcon: ({ color, size }) => <Octicons name="person" size={size} color={color as string} />,
          }}
        />
        {/* Reached from the + menu and Explore, so it has no tab of its own. It is
            hidden with tabBarButton, not href: null: in this expo-router version
            href: null marks the route hidden, and hidden routes redirect to the
            first tab, which made Suggest a Space impossible to open. */}
        <Tabs.Screen
          name="suggestions"
          options={{
            title: 'Suggest a Space',
            tabBarButton: () => null,
            tabBarItemStyle: { display: 'none' },
          }}
        />
      </Tabs>
      <AddActionSheet
        visible={addMenu !== null}
        onClose={() => setAddMenu(null)}
        onRate={() => openFromMenu('ratings')}
        onSuggest={() => openFromMenu('suggestions')}
      />
    </>
  );
}
