export default {
  expo: {
    name: "Noiseless",
    slug: "noiseless-mobile",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "dark",
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    ios: {
      supportsTablet: true
    },
    android: {
      adaptiveIcon: {
        backgroundColor: "#2C265B",
        foregroundImage: "./assets/icon.png",
      },
      predictiveBackGestureEnabled: false,
      package: "com.brunoferr.noiselessmobile"
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    extra: {
      eas: {
        projectId: "71241e15-c4f8-41f8-8276-0c6fd1fc3eaf"
      },
      // Agora ele aceita o process.env injetado pelo eas.json!
      apiUrl: process.env.API_URL || "https://noiseless-server.onrender.com"
    }
  }
};