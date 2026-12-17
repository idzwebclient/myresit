/*! © Trulab Production. Developed by Trulab Studio Division. */
import { createContext, useContext } from "react";
import type { Feature } from "../shared/features";

export const Features = createContext<readonly Feature[]>([]);

export const useFeature = (feature: Feature) => useContext(Features).includes(feature);
