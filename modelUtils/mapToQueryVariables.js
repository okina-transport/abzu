/*
 *  Licensed under the EUPL, Version 1.2 or – as soon they will be approved by
the European Commission - subsequent versions of the EUPL (the "Licence");
You may not use this work except in compliance with the Licence.
You may obtain a copy of the Licence at:

  https://joinup.ec.europa.eu/software/page/eupl

Unless required by applicable law or agreed to in writing, software
distributed under the Licence is distributed on an "AS IS" basis,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the Licence for the specific language governing permissions and
limitations under the Licence. */


import { defaultLimitations } from '../models/Limitations';
import { netexifyPlaceEquipment } from '../models/stopPlaceUtils'
import PARKING_TYPE from "../models/parkingType";
import { mapOpeningHoursToVariables } from "./openingHoursHelpers";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);

const helpers = {};

helpers.mapQuayToVariables = quay => {
  let quayVariables = {
    id: quay.id,
    geometry: null,
    compassBearing: quay.compassBearing,
    publicCode: quay.publicCode,
    accessibilityAssessment: formatAccessibilityAssements(
      quay.accessibilityAssessment
    ),
    keyValues: quay.keyValues,
    placeEquipments: netexifyPlaceEquipment(quay.placeEquipments),
    description: {
      value: quay.description,
      lang: 'fr'
    }
  };

  quayVariables.privateCode = {
    value: quay.privateCode || '',
  };

  if (quay.location) {
    quayVariables.geometry = {
      coordinates: [[quay.location[1], quay.location[0]]],
      type: 'Point'
    };
  }
  helpers.removeTypeNameRecursively(quayVariables);
  return quayVariables;
};

helpers.getFullUTCString = (time, date) => {
  const timeString = dayjs(time).utc().format('HH:mm:ss');
  // Do not format this to UTC in order to retain correct date, 2017-09-1500:02+GMT will be 2017-08... in UTC
  const dateString = dayjs(date).format('YYYY-MM-DD');
  return (
    dayjs(`${dateString} ${timeString}`).format(
      'YYYY-MM-DDTHH:mm:ss.SSS'
    ).toString() + 'Z'
  );
};

helpers.mapGroupOfStopPlaceToVariables = groupOfStopPlace => {
  return ({
    id: groupOfStopPlace.id,
    name: createEmbeddableMultilingualString(groupOfStopPlace.name),
    description: createEmbeddableMultilingualString(groupOfStopPlace.description),
    members: groupOfStopPlace.members.map(member => ({
      ref: member.id
    }))
  });
};

helpers.mapChildStopToVariables = (original, userInput) => {
  const stop = JSON.parse(JSON.stringify(original));

  const child = helpers.mapDeepStopToVariables(original, null);

  let variables = {
    id: stop.parentStop.id,
    children: [child],
    name: stop.parentStop.name
  };

  if (stop.parentStop.location) {
    variables.coordinates = [[stop.parentStop.location[1], stop.parentStop.location[0]]];
  }

  if (userInput) {
    const { timeFrom, timeTo, dateFrom, dateTo, comment } = userInput;

    let validPeriod = {};

    if (timeFrom && dateFrom) {
      validPeriod.fromDate = helpers.getFullUTCString(timeFrom, dateFrom);
    }

    if (timeTo && dateTo) {
      validPeriod.toDate = helpers.getFullUTCString(timeTo, dateTo);
    }

    variables.validBetween = validPeriod;

    variables.versionComment = comment;
  }
  helpers.removeTypeNameRecursively(variables);
  return variables;
}

helpers.mapParentStopToVariables = (original, userInput) => {
  const stop = JSON.parse(JSON.stringify(original));
  const children = stop.children.map(child => helpers.mapDeepStopToVariables(child, null));

  let parentStopVariables = {
    name: stop.name,
    description: stop.description || null,
    alternativeNames: stop.alternativeNames || null,
    children: children
  };

  if (stop.id) {
    parentStopVariables.id = stop.id;
  } else {
    parentStopVariables.stopPlaceIds = stop.children.map( child => child.id )
  }

  if (stop.location) {
    parentStopVariables.coordinates = [[stop.location[1], stop.location[0]]];
  }

  if (userInput) {
    const { timeFrom, timeTo, dateFrom, dateTo, comment } = userInput;

    let validPeriod = {};

    if (timeFrom && dateFrom) {
      validPeriod.fromDate = helpers.getFullUTCString(timeFrom, dateFrom);
    }

    if (timeTo && dateTo) {
      validPeriod.toDate = helpers.getFullUTCString(timeTo, dateTo);
    }

    parentStopVariables.validBetween = validPeriod;

    parentStopVariables.versionComment = comment;
  }
  helpers.removeTypeNameRecursively(parentStopVariables);
  return parentStopVariables;
};

const createEmbeddableMultilingualString = string => ({
  value: string || '',
  lang: 'fr'
});

// properly maps object when Object is used as InputObject and not shallow variables for query
helpers.mapDeepStopToVariables = original => {
  let stopPlace = helpers.mapStopToVariables(original, null);
  stopPlace.name = createEmbeddableMultilingualString(stopPlace.name);
  stopPlace.description = createEmbeddableMultilingualString(stopPlace.description);

  if (stopPlace.coordinates) {
    stopPlace.geometry = {
      coordinates: stopPlace.coordinates.slice(),
      type: 'Point'
    };
    delete stopPlace.coordinates;
  }
  return stopPlace;
}

helpers.removeTypeNameRecursively = (variablesObject) => {
  for(var property in variablesObject) {
    if (property === '__typename')
      delete variablesObject[property];
    else if (typeof variablesObject[property] === 'object')
      helpers.removeTypeNameRecursively(variablesObject[property]);
  }
}

helpers.mapStopToVariables = (original, userInput) => {
  const stop = JSON.parse(JSON.stringify(original));
  let stopVariables = {
    id: stop.id,
    name: stop.name,
    publicCode: stop.publicCode,
    description: stop.description || null,
    stopPlaceType: stop.stopPlaceType,
    otherTransportModes: stop.otherTransportModes,
    quays: stop.quays.map(quay => helpers.mapQuayToVariables(quay)),
    accessibilityAssessment: formatAccessibilityAssements(
      stop.accessibilityAssessment
    ),
    keyValues: stop.keyValues,
    placeEquipments: netexifyPlaceEquipment(stop.placeEquipments),
    alternativeNames: stop.alternativeNames,
    weighting: stop.weighting,
    submode: stop.submode,
    transportMode: stop.transportMode,
    tariffZones: (stop.tariffZones || []).map(tz => ({
      ref: tz.id
    })),
    adjacentSites: stop.adjacentSites
  };

  stopVariables.privateCode = {
    value: stop.privateCode || '',
  };

  if (userInput) {
    const { timeFrom, timeTo, dateFrom, dateTo, comment } = userInput;

    let validPeriod = {};

    if (timeFrom && dateFrom) {
      validPeriod.fromDate = helpers.getFullUTCString(timeFrom, dateFrom);
    }

    if (timeTo && dateTo) {
      validPeriod.toDate = helpers.getFullUTCString(timeTo, dateTo);
    }

    stopVariables.validBetween = validPeriod;

    stopVariables.versionComment = comment;
  }

  if (stop.location) {
    stopVariables.coordinates = [[stop.location[1], stop.location[0]]];
  }
  helpers.removeTypeNameRecursively(stopVariables);
  return stopVariables;
};

helpers.mapPathLinkToVariables = pathLinks => {
  return pathLinks.map(source => {
    let pathLink = JSON.parse(JSON.stringify(source));

    // TODO : Move these to stripRedundantFields, write test for this

    if (pathLink.from && pathLink.from.placeRef) {
      if (pathLink.from.placeRef.addressablePlace) {
        delete pathLink.from.placeRef.addressablePlace;
      }
    }

    if (pathLink.to && pathLink.to.placeRef) {
      if (pathLink.to.placeRef.addressablePlace) {
        delete pathLink.to.placeRef.addressablePlace;
      }
    }

    pathLink.transferDuration = {
      defaultDuration: source.estimate
    };

    if (pathLink.inBetween && pathLink.inBetween.length) {
      pathLink.geometry = {
        type: 'LineString',
        coordinates: pathLink.inBetween.map(latlng => latlng.reverse())
      };
    }
    helpers.removeTypeNameRecursively(pathLink);
    return stripRedundantFields(pathLink);
  });
};

const isSameParkingValue = (a, b) =>
  JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);

helpers.mapParkingToVariables = (parkingArr, parentRef, originalParkingArr = []) => {
  return parkingArr.map(source => {
    const original = source.id
      ? (originalParkingArr || []).find(p => p && p.id === source.id)
      : null;
    const changed = (...keys) => !original || keys.some(key => !isSameParkingValue(source[key], original[key]));

    let parking = original ? {} : {
      parkingProperties: [],
      parkingAreas: []
    };

    if (changed('totalCapacity')) {
      parking.totalCapacity = Number(source.totalCapacity) || 0;
    }

    if (!original || parentRef) {
      parking.parentSiteRef = parentRef;
    }

    ['parkingVehicleTypes', 'validBetween', 'keyValues', 'covered'].forEach(key => {
      if (changed(key)) {
        parking[key] = source[key];
      }
    });

    if (source.id) {
      parking.id = source.id;
    }

    if (source.parkingType && changed('parkingType')) {
      if(PARKING_TYPE.BIKE_PARKING === source.parkingType){
        source.parkingType = null;
      }
      parking.parkingType = source.parkingType;
    }

    if (source.typeOfParkingRef && changed('typeOfParkingRef')) {
      parking.typeOfParkingRef = source.typeOfParkingRef;
    }

    if (source.parkingLayout && changed('parkingLayout')) {
      parking.parkingLayout = source.parkingLayout;
    }

    if (source.secure !== undefined && changed('secure')) {
      parking.secure = source.secure;
    }

    if (source.parkingPaymentProcess && changed('parkingPaymentProcess')) {
      parking.parkingPaymentProcess = source.parkingPaymentProcess;
    }

    if (source.placeEquipments && changed('placeEquipments')) {
      parking.placeEquipments = netexifyPlaceEquipment(source.placeEquipments);
      if (original && original.placeEquipments) {
        Object.keys(original.placeEquipments)
          .filter(key => key !== 'id' && original.placeEquipments[key] && !source.placeEquipments[key])
          .forEach(key => {
            parking.placeEquipments[key] = [];
          });
      }
    }

    if (source.rechargingAvailable !== undefined && changed('rechargingAvailable')) {
      parking.rechargingAvailable = source.rechargingAvailable;
    }

    if (source.carpoolingAvailable !== undefined && changed('carpoolingAvailable')) {
      parking.carpoolingAvailable = source.carpoolingAvailable;
    }

    if (source.carsharingAvailable !== undefined && changed('carsharingAvailable')) {
      parking.carsharingAvailable = source.carsharingAvailable;
    }

    if (!original) {
      if (source.numberOfSpaces || source.numberOfSpacesWithRechargePoint || source.numberOfSpacesForRegisteredDisabledUserType || source.numberOfCarsharingSpaces) {
        parking.parkingProperties = [{
          spaces: [
            {
              parkingUserType: 'allUsers',
              numberOfSpaces: source.numberOfSpaces,
              numberOfSpacesWithRechargePoint: source.numberOfSpacesWithRechargePoint,
              numberOfCarsharingSpaces: source.numberOfCarsharingSpaces
            },
            {
              parkingUserType: 'registeredDisabled',
              numberOfSpaces: source.numberOfSpacesForRegisteredDisabledUserType
            }
          ]
        }];
      }
    } else {
      const spaces = [];
      const allUsersSpace = {};
      ['numberOfSpaces', 'numberOfSpacesWithRechargePoint', 'numberOfCarsharingSpaces'].forEach(key => {
        if (changed(key)) {
          allUsersSpace[key] = source[key] === undefined ? null : source[key];
        }
      });
      if (Object.keys(allUsersSpace).length) {
        spaces.push(Object.assign({ parkingUserType: 'allUsers' }, allUsersSpace));
      }
      if (changed('numberOfSpacesForRegisteredDisabledUserType')) {
        spaces.push({
          parkingUserType: 'registeredDisabled',
          numberOfSpaces: source.numberOfSpacesForRegisteredDisabledUserType === undefined ? null : source.numberOfSpacesForRegisteredDisabledUserType
        });
      }
      if (spaces.length) {
        parking.parkingProperties = [{ spaces }];
      }
    }

    const parkingAreas = [];
    if (source.numberOfCarsharingSpaces && changed('numberOfCarsharingSpaces')) {
      parkingAreas.push({
        id : source.id,
        specificParkingAreaUsage: 'autopartage',
        totalCapacity: source.numberOfCarsharingSpaces
      });
    }
    if (source.numberOfCarpoolingSpaces && changed('numberOfCarpoolingSpaces')) {
      parkingAreas.push({
        id : source.id,
        specificParkingAreaUsage: 'covoiturage',
        totalCapacity: source.numberOfCarpoolingSpaces
      });
    }
    if (source.numberOfSpacesForRegisteredDisabledUserType && changed('numberOfSpacesForRegisteredDisabledUserType')) {
      parkingAreas.push({
        id : source.id,
        specificParkingAreaUsage: 'handicap',
        totalCapacity: source.numberOfSpacesForRegisteredDisabledUserType
      });
    }
    if (parkingAreas.length) {
      parking.parkingAreas = parkingAreas;
    }

    if (changed('name')) {
      parking.name = {
        value: source.name,
        lang: 'fr'
      };
    }

    if(source.description != null && changed('description')){
      parking.description = {
        value: source.description,
        lang: 'fr'
      }
    }

    if (source.location && changed('location')) {
      let coordinates = source.location
        .map(c => {
          if (!isFloat(c)) {
            return parseFloat(c + '.0000001');
          }
          return c;
        })
        .reverse();

      parking.geometry = {
        type: 'Point',
        coordinates: [coordinates]
      };
    } else if (!original) {
      parking.geometry = null;
    }
    helpers.removeTypeNameRecursively(parking);
    return parking;
  });
};

helpers.mapPointOfInterestToVariables = (poi, parentRef) => {
  return poi.map(source => {
    let pointOfInterest = {
      parentSiteRef: parentRef,
      validBetween: source.validBetween,
      classifications: [],
      keyValues: source.keyValues,
      accessibilityAssessment: formatAccessibilityAssements(
          source.accessibilityAssessment
      ),
      name : {
        value : source.name,
        lang : 'fr'
      },
      description : {
        value : source.description,
        lang : 'fr'
      },
      pointOfInterestFacilitySet: {}
    };
    if (source.id) {
      pointOfInterest.id = source.id;
    }

    if (source.inseeCode) {
      pointOfInterest.inseeCode = source.inseeCode;
    }

    if (source.address) {
      pointOfInterest.address = source.address;
    }

    if (source.city) {
      pointOfInterest.city = source.city;
    }

    if (source.postalCode) {
      pointOfInterest.postalCode = source.postalCode;
    }

    if (source.location) {
      let coordinates = source.location
          .map(c => {
            if (!isFloat(c)) {
              return parseFloat(c + '.0000001');
            }
            return c;
          })
          .reverse();

      pointOfInterest.geometry = {
        type: 'Point',
        coordinates: [coordinates]
      };
    } else {
      pointOfInterest.geometry = null;
    }

    if (source.ticketFacility) {
      pointOfInterest.pointOfInterestFacilitySet.ticketingFacility = source.ticketFacility;
    }

    if (source.ticketServiceFacility) {
      pointOfInterest.pointOfInterestFacilitySet.ticketingServiceFacility = source.ticketServiceFacility;
    }

    if (source.placeEquipments) {
      pointOfInterest.placeEquipments = netexifyPlaceEquipment(source.placeEquipments);
    }

    if(source.pointOfInterestOpeningHours) {
      pointOfInterest.pointOfInterestOpeningHours = mapOpeningHoursToVariables(source.pointOfInterestOpeningHours);
    }

    if (source.classifications) {
      pointOfInterest.classifications = source.classifications.map(sourceClassification => {
        let classification = {
          name : {
            value : sourceClassification.name,
            lang : 'fr'
          }
        };

        if (sourceClassification.id) {
          classification.id = sourceClassification.id;
        }

        if (sourceClassification.osm) {
          classification.osm = sourceClassification.osm;
        }

        if (sourceClassification.active) {
          classification.active = sourceClassification.active;
        }

        if (sourceClassification.parent) {
          let parent = {
            id : sourceClassification.parent.id,
            name : {
              value : sourceClassification.parent.name,
              lang: 'fr'
            },
            osm : sourceClassification.parent.osm,
            active : sourceClassification.parent.active
          };
          classification.parent = parent;
        }

        return classification;
      });
    }

    helpers.removeTypeNameRecursively(pointOfInterest);
    return pointOfInterest;
  })
}

const stripRedundantFields = pathLink => {
  delete pathLink.estimate;
  delete pathLink.duration;
  delete pathLink.inBetween;

  if (pathLink.to && pathLink.to.addressablePlace) {
    delete pathLink.to.addressablePlace.geometry;
  }

  if (pathLink.from && pathLink.from.addressablePlace) {
    delete pathLink.from.addressablePlace.geometry;
  }

  return pathLink;
};

const formatAccessibilityAssements = assements => {
  if (assements && assements.limitations) {
    Object.keys(defaultLimitations).map(key => {
      if (!assements.limitations[key]) {
        assements.limitations[key] = 'UNKNOWN';
      }
    });
  }
  return assements;
};

const isFloat = n => Number(n) === n && n % 1 !== 0;

export default helpers;
