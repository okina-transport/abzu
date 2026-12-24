const LIMIT_MESSAGE_IDS = {
    "ParentZoneRef": "import_error_netex_parking_depth",
    "ParkingProperties": "import_error_netex_parking_properties"
};

/**
 * Details of a NeTEx TEMPLATE error: invalid TypeOfFrame, or parking limit (depth, number of ParkingProperties) exceeded.
 * Returns null for the other TEMPLATE errors.
 */
export const formatNetexTemplateError = (params, formatMessage) => {
    const {field, entity, entityId, errorValue, expectedValue, maxValue, line} = params || {};
    let detail;
    if (expectedValue) {
        const received = errorValue || formatMessage({id: 'import_error_netex_no_value'});
        detail = formatMessage({id: 'import_error_netex_type_of_frame'}, {field, entity, entityId, expectedValue, received});
    } else if (maxValue && LIMIT_MESSAGE_IDS[field]) {
        detail = formatMessage({id: LIMIT_MESSAGE_IDS[field]}, {entityId, errorValue, maxValue});
    } else {
        return null;
    }
    return line ? formatMessage({id: 'import_error_netex_line'}, {line, detail}) : detail;
};
