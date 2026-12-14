module.exports = {
  "expo": {
    "name": "AquaSense UJ",
    "slug": "aquasense-uj",
    "version": "1.0.0",
    "sdkVersion": "54.0.0",
    "scheme": "aquasense-uj",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "dark",
    "splash": {
      "image": "./assets/splash-icon.png",
      "resizeMode": "contain",
      "backgroundColor": "#0a0e1a"
    },
    "assetBundlePatterns": [
      "**/*"
    ],
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "ac.za.uj.aquasense",
      "infoPlist": {
        "NSLocationWhenInUseUsageDescription": "AquaSense shows nearby water quality nodes on the campus map.",
        "NSLocationAlwaysUsageDescription": "AquaSense uses location for the campus map."
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#eaf6fc"
      },
      "package": "ac.za.uj.aquasense",
      "googleServicesFile": process.env.GOOGLE_SERVICES_JSON ?? "./google-services.json",
      "permissions": [
        "ACCESS_FINE_LOCATION",
        "ACCESS_COARSE_LOCATION",
        "RECEIVE_BOOT_COMPLETED",
        "VIBRATE"
      ],
      "config": {
        "googleMaps": {
          "apiKey": process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || ""
        }
      }
    },
    "web": {
      "favicon": "./assets/favicon.png"
    },
    "plugins": [
      "expo-router",
      [
        "expo-notifications",
        {
          "icon": "./assets/notification-icon.png",
          "color": "#0fa0df",
          "sounds": []
        }
      ],
      [
          "expo-splash-screen",
          {
            "image": "./assets/splash-icon.png",
            "imageWidth": 200,
            "resizeMode": "contain",
            "backgroundColor": "#f4fafd"
          }
      ]
    ],
    "experiments": {
      "typedRoutes": false
    },
    "extra": {
      "router": {},
      "eas": {
        "projectId": "e16aed92-a2a6-4539-a904-17051165e08e"
      }
    },
    "owner": "lebohangmasalesa"
  }
}


