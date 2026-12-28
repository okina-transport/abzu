import {withApollo} from "react-apollo";
import {connect} from "react-redux";
import {injectIntl} from "react-intl";
import React, {Component} from 'react';
import {formatNetexTemplateError} from '../../utils/netexTemplateError';

const ERROR_TYPE_MESSAGE_IDS = {
    "TEMPLATE": "import_error_type_template",
    "ENCODING": "import_error_type_encoding",
    "MISSING_DATA": "import_error_type_missing_data",
    "DUPLICATE_ID_FILE": "import_error_type_duplicate_id_file",
    "INVALID_FORMAT_NUMBER": "import_error_type_invalid_format_number",
    "INVALID_FORMAT_COORDINATE": "import_error_type_invalid_format_coordinate",
    "INVALID_FORMAT_ENUM": "import_error_type_invalid_format_enum",
    "INVALID_FORMAT_DATE": "import_error_type_invalid_format_date",
    "NO_DATA_ROWS": "import_error_type_no_data_rows_parking",
    "TOO_MANY_ERRORS": "import_error_type_too_many_errors",
    "NO_DATA_IMPORTED": "import_error_type_no_data_imported_parking",
    "HTTP_ERROR": "import_error_type_http_error",
    "NOT_GBFS_FILE": "import_error_type_not_gbfs_file",
    "UNSUPPORTED_GBFS_VERSION": "import_error_type_unsupported_gbfs_version",
    "MISSING_REQUIRED_GBFS_FEED": "import_error_type_missing_required_gbfs_feed",
    "MISSING_OPTIONAL_GBFS_FEED": "import_warning_missing_optional_gbfs_feed",
    "INVALID_JSON": "import_error_type_invalid_json",
    "UNEXPECTED": "import_error_type_unexpected"
};

// duplicated ids of a GBFS feed, by id field
const GBFS_DUPLICATE_ID_MESSAGE_IDS = {
    "station_id": "import_error_gbfs_duplicate_station_id",
    "vehicle_type_id": "import_error_gbfs_duplicate_vehicle_type_id"
};

const MAX_VISIBLE_ERRORS = 10;

class ImportParkingStats extends Component {

    constructor(props) {
        super(props);
        this.state = {
            data: [],
            loading: true,
            error: null,
            emptyResult: false,
            expandedErrors: {}
        };
        this.fetchData = this.fetchData.bind(this);
    }

    async fetchData() {
        try {

            const tiamatBaseUrl = window.config.tiamatBaseUrl.substring(0, window.config.tiamatBaseUrl.indexOf("graphql"));
            const url = tiamatBaseUrl + "parking/parking_import_list";

            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': 'Bearer ' + localStorage.getItem("ABZU::jwt"),
                }
            });


            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            const jsonData = await response.json();
            this.setState(prevState => {

                if (jsonData == null || jsonData.length == 0) {
                    return {emptyResult: true, loading: false};
                } else if (JSON.stringify(prevState.data) !== JSON.stringify(jsonData)) {
                    return {data: jsonData, loading: false, emptyResult: false};
                }
                return null;
            });
        } catch (error) {
            this.setState({error, loading: false});
        }
    }

    componentDidMount() {
        this.fetchData();
        //call data recovery every 15s
        this.intervalId = setInterval(this.fetchData, 15000);
    }

    componentWillUnmount() {
        clearInterval(this.intervalId); // Clear interval on component unmount
    }

    /**
     * Error on a field of a GBFS file, held or not by a station, a vehicle type or a pricing plan.
     * The message without entity uses the id suffixed by "_no_entity".
     */
    formatGbfsFieldError(messageId, params, formatMessage) {
        const {file, entity, entityId, position, field, value} = params;
        if (!entity) {
            return formatMessage({id: messageId + '_no_entity'}, {file, field, value});
        }
        const entityLabel = formatMessage({id: 'gbfs_entity_' + entity});
        const entityRef = entityId || formatMessage({id: 'gbfs_entity_position'}, {position});
        return formatMessage({id: messageId}, {file, entityLabel, entityRef, field, value});
    }

    formatError(err, formatMessage) {
        if (err.code === 'FIELD_TOO_LONG' && err.params && err.params.file) {
            const {file, entity, entityId, position, field, length, maxLength} = err.params;
            const values = {file, field, length: Number(length), maxLength: Number(maxLength)};
            if (entity !== 'station') {
                return formatMessage({id: 'import_error_gbfs_field_too_long_no_entity'}, values);
            }
            const entityRef = entityId || formatMessage({id: 'gbfs_entity_position'}, {position});
            return formatMessage({id: 'import_error_gbfs_station_field_too_long'}, {...values, entityRef});
        }
        if (err.code === 'FIELD_TOO_LONG') {
            const {field, line, entity, entityId, length, maxLength} = err.params || {};
            return formatMessage({id: line ? 'import_error_field_too_long' : 'import_error_field_too_long_no_line'},
                {
                    field: field || '',
                    line,
                    entity: entity || '',
                    entityId: entityId || '',
                    length: length || '',
                    maxLength: maxLength || ''
                });
        }
        if (err.code === 'FIELD_TRUNCATED' && err.params && err.params.entity === 'station' && err.params.field === 'address') {
            const {entityId, position, originalLength, maxLength} = err.params;
            const entityRef = entityId || formatMessage({id: 'gbfs_entity_position'}, {position});
            return formatMessage({id: 'import_warning_gbfs_station_address_truncated'},
                {entityRef, originalLength: Number(originalLength), maxLength: Number(maxLength)});
        }
        if (err.code === 'FIELD_TRUNCATED') {
            const {field, entityId, originalLength, maxLength} = err.params || {};
            return formatMessage({id: 'import_warning_field_truncated'},
                {
                    field: field || '',
                    entityId: entityId || '',
                    originalLength: originalLength || '',
                    maxLength: maxLength || ''
                });
        }
        if (err.code === 'INVALID_FORMAT_ID') {
            const {line, entity, errorValue} = err.params || {};
            return formatMessage({id: line ? 'import_error_type_invalid_format_id' : 'import_error_type_invalid_format_id_no_line'},
                {line, entity: entity || 'NeTEx', errorValue: errorValue || ''});
        }
        if (err.code === 'MISSING_DATA' && err.params && err.params.field && err.params.entity) {
            const {field, line, entity, entityId} = err.params;
            return formatMessage({id: line ? 'import_error_missing_data_netex_detail' : 'import_error_missing_data_netex_detail_no_line'},
                {field, line, entity, entityId: entityId || ''});
        }
        if (err.code === 'INVALID_FORMAT_COORDINATE' && err.params && err.params.file) {
            const {entityId, position, coordinates} = err.params;
            const entityRef = entityId || formatMessage({id: 'gbfs_entity_position'}, {position});
            return formatMessage({id: 'import_error_gbfs_invalid_station_coordinates'}, {
                entityRef,
                coordinates
            });
        }
        if (err.code === 'DUPLICATE_ID_FILE' && err.params && GBFS_DUPLICATE_ID_MESSAGE_IDS[err.params.field]) {
            return formatMessage({id: GBFS_DUPLICATE_ID_MESSAGE_IDS[err.params.field]}, {
                id: err.params.errorValue
            });
        }
        if (err.code === 'NO_DATA_ROWS' && err.params && err.params.file) {
            return formatMessage({id: 'import_error_gbfs_no_station'}, {
                file: err.params.file
            });
        }
        if (err.code === 'MISSING_DATA' && err.params && err.params.file && !err.params.field) {
            return formatMessage({id: 'import_warning_gbfs_optional_feed_errors'}, {
                file: err.params.file
            });
        }
        if (err.code === 'MISSING_REQUIRED_FIELD' && err.params) {
            return this.formatGbfsFieldError('import_error_gbfs_missing_required_field', err.params, formatMessage);
        }
        if (err.code === 'MISSING_OPTIONAL_FIELD' && err.params) {
            const {entity, entityId, position, field} = err.params;
            if (entity === 'station' && field === 'capacity') {
                const entityRef = entityId || formatMessage({id: 'gbfs_entity_position'}, {position});
                return formatMessage({id: 'import_warning_gbfs_station_missing_capacity'}, {entityRef});
            }
            return this.formatGbfsFieldError('import_warning_gbfs_missing_optional_field', err.params, formatMessage);
        }
        if (err.code === 'INVALID_OPTIONAL_FIELD' && err.params) {
            err.params.value = err.params.value == null ? "" : err.params.value;
            return this.formatGbfsFieldError('import_warning_gbfs_invalid_optional_field', err.params, formatMessage);
        }
        if (err.code === 'UNKNOWN_VEHICLE_TYPE' && err.params) {
            return formatMessage({id: "import_error_unknown_vehicle_type"}, err.params);
        }
        if (err.code === 'INVALID_FORMAT_NUMBER' && err.params && err.params.file) {
            const messageId = err.params.expected === 'integer' ? 'import_error_gbfs_invalid_integer' : 'import_error_gbfs_invalid_number';
            return this.formatGbfsFieldError(messageId, err.params, formatMessage);
        }
        if (err.code === 'ENCODING' && err.params && err.params.file) {
            return formatMessage({id: 'import_error_type_encoding_file'}, {file: err.params.file});
        }
        if (err.code === 'MISSING_DATA' && err.params && err.params.field) {
            return formatMessage({id: 'import_error_missing_data_detail'}, err.params);
        }
        if (err.code === 'HTTP_ERROR' && err.params && err.params.file && !err.params.httpStatus) {
            // the server could not be reached: there is no HTTP status
            return formatMessage({id: 'import_error_type_http_error_no_status'}, {file: err.params.file});
        }
        // an error without message (unknown code) is shown as an unexpected error
        const message = formatMessage({id: ERROR_TYPE_MESSAGE_IDS[err.code] || 'import_error_type_unexpected'}, err.params);
        if (err.code !== 'TEMPLATE' || !err.params) {
            return message;
        }
        const netexDetail = formatNetexTemplateError(err.params, formatMessage);
        if (netexDetail) {
            return (
                <React.Fragment>
                    <div>{message}</div>
                    <div>{netexDetail}</div>
                </React.Fragment>
            );
        }
        const {unExpectedColumns, missingColumns, orderIssue, line, column, detail} = err.params;
        return (
            <React.Fragment>
                <div>{message}</div>
                {line ?
                    <div>{formatMessage({id: column ? 'import_error_xml_location_with_column' : 'import_error_xml_location'}, {
                        line,
                        column
                    })}</div> : null}
                {detail ? <div>{formatMessage({id: 'import_error_xml_detail'}, {detail})}</div> : null}
                {err.params.field === 'SiteFrame' ?
                    <div>{formatMessage({id: 'import_error_template_parking_site_frame'}, err.params)}</div> : null}
                {unExpectedColumns ?
                    <div>{formatMessage({id: 'import_error_template_unexpected_columns'}, {columns: unExpectedColumns})}</div> : null}
                {missingColumns ?
                    <div>{formatMessage({id: 'import_error_template_missing_columns'}, {columns: missingColumns})}</div> : null}
                {orderIssue === 'true' ? <div>{formatMessage({id: 'import_error_template_order_issue'})}</div> : null}
            </React.Fragment>
        );
    }

    toggleErrors(itemId) {
        this.setState(prevState => ({
            expandedErrors: {
                ...prevState.expandedErrors,
                [itemId]: !prevState.expandedErrors[itemId]
            }
        }));
    }

    renderErrors(item, formatMessage) {
        if (!item.errors || item.errors.length === 0) {
            return null;
        }
        const version = item.version;
        // the "too many errors" alert is shown first, so that it stays visible when the list is collapsed
        const alerts = item.errors.filter(err => err.code === 'TOO_MANY_ERRORS' && err.code !== 'VERSION');
        const errors = item.errors.filter(err => err.code !== 'TOO_MANY_ERRORS' && err.code !== 'VERSION');
        const expanded = !!this.state.expandedErrors[item.id];
        const collapsible = errors.length > MAX_VISIBLE_ERRORS;
        const visibleErrors = collapsible && !expanded ? errors.slice(0, MAX_VISIBLE_ERRORS) : errors;
        return (
            <React.Fragment>
                {version ? (
                    <div>
                        {formatMessage({id: "gbfs_version_label"}, {version})}
                    </div>
                ) : null}
                {version && version !== '2.3' && version.startsWith('2.') ? (
                    <div>
                        {formatMessage({id: "gbfs_control_version_label"}, {version})}
                    </div>
                ) : null}
                {alerts.map((err, index) => (
                    <div key={'alert-' + index} style={styles.alert}>
                        {this.formatError(err, formatMessage)}
                    </div>
                ))}
                {visibleErrors.map((err, index) => (
                    <div key={index} style={err.severity === 'WARNING' ? styles.warning : undefined}>
                        {this.formatError(err, formatMessage)}
                    </div>
                ))}
                {collapsible ? (
                    <button type="button" style={styles.toggleButton} onClick={() => this.toggleErrors(item.id)}>
                        {expanded
                            ? formatMessage({id: 'import_errors_show_less'})
                            : formatMessage({id: 'import_errors_show_more'}, {count: errors.length - MAX_VISIBLE_ERRORS})}
                    </button>
                ) : null}
            </React.Fragment>
        );
    }

    formatDate(timestamp) {
        if (!timestamp) return '';
        const date = new Date(timestamp * 1000);
        return date.toLocaleString(); // Format date as a readable string
    }

    getStatusStyle(status) {
        switch (status) {
            case 'FINISHED':
                return styles.statusFinished;
            case 'FAILED':
                return styles.statusFailed;
            case 'PROCESSING':
                return styles.statusProcessing;
            default:
                return {};
        }
    }


    render() {

        const {data, loading, error, emptyResult} = this.state;
        const {intl: {formatMessage}} = this.props;


        if (emptyResult) {
            return <div>Aucun import effectué</div>;
        }


        if (loading) {
            return <div>Chargement de l'historique des imports...</div>;
        }

        if (error) {
            return <div>Error: {error.message}</div>;
        }

        return (
            <div>
                <div style={styles.tableWrapper}>
                    <table style={styles.table}>
                        <thead>
                        <tr>
                            <th style={styles.th}>ID</th>
                            <th style={styles.th}>Filename</th>
                            <th style={styles.th}>Started</th>
                            <th style={styles.th}>Finished</th>
                            <th style={styles.th}>Status</th>
                            <th style={styles.th}>Error detail</th>
                        </tr>
                        </thead>
                        <tbody>
                        {data.map(item => (
                            <tr key={item.id}>
                                <td style={styles.td}>{item.id}</td>
                                <td style={styles.td}>{item.fileName}</td>
                                <td style={styles.td}>{this.formatDate(item.started)}</td>
                                <td style={styles.td}>{this.formatDate(item.finished)}</td>
                                <td
                                    style={{
                                        ...styles.td,
                                        ...this.getStatusStyle(item.status)
                                    }}
                                >
                                    {item.status}
                                </td>
                                <td style={styles.td}>
                                    {this.renderErrors(item, formatMessage)}
                                    {item.userMessage ? <div>{item.userMessage}</div> : null}
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    }

}

const styles = {
    table: {
        width: '90%',
        borderCollapse: 'collapse',
        marginTop: '30px'
    },
    tableWrapper: {
        display: 'flex',
        justifyContent: 'center',
        marginTop: 30,
    },
    statusFinished: {
        backgroundColor: 'lightgreen',
        color: 'black',
    },
    statusFailed: {
        backgroundColor: 'lightcoral',
        color: 'black',
    },
    statusProcessing: {
        backgroundColor: 'lightblue',
        color: 'black',
    },
    warning: {
        color: 'darkorange',
    },
    alert: {
        fontWeight: 'bold',
        color: 'firebrick',
        marginBottom: '6px',
    },
    toggleButton: {
        marginTop: '6px',
        background: 'none',
        border: 'none',
        padding: 0,
        color: '#1976d2',
        textDecoration: 'underline',
        cursor: 'pointer'
    },
    th: {
        border: '1px solid black',
        padding: '8px',
        textAlign: 'center',
        backgroundColor: '#f2f2f2'
    },
    td: {
        border: '1px solid black',
        padding: '8px',
        textAlign: 'center'
    }
};

const mapStateToProps = state => ({
    kc: state.roles.kc
});

export default withApollo(connect(mapStateToProps)(injectIntl(ImportParkingStats)));